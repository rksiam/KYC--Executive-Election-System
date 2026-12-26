import React, { useMemo, useState } from 'react';
import { AlertTriangle, Check, Minus, Plus, RefreshCw, RotateCcw, Send, ShieldCheck, User } from 'lucide-react';
import type { Candidate, CandidateIndexEntry, ElectionMeta, Seat, Voter } from '../services/firebase';
import {
  auditPostalAndPaperTallies,
  reconcileTotalsFromSources,
  submitPaperTallyBatch,
} from '../services/firebase';

export interface PaperTallyPanelProps {
  seats: Record<string, Seat>;
  candidates: Record<string, Candidate>;
  publishedTallies: Record<string, number>;
  paperTallies: Record<string, number>;
  voters?: Record<string, Voter>;
  candidateIndexMap?: CandidateIndexEntry[];
  meta?: ElectionMeta;
  onNotify?: (text: string, tone: 'success' | 'error') => void;
}

function normalizeAvatarUrl(url?: string): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  const match =
    trimmed.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/) ||
    trimmed.match(/drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/) ||
    trimmed.match(/drive\.google\.com\/uc\?(?:[^&]*&)*id=([a-zA-Z0-9_-]+)/) ||
    trimmed.match(/drive\.google\.com\/thumbnail\?(?:[^&]*&)*id=([a-zA-Z0-9_-]+)/);
  if (match && match[1]) {
    return `https://drive.google.com/thumbnail?id=${match[1]}&sz=w160`;
  }
  return trimmed;
}

function CompactAvatar({ url, name }: { url?: string; name: string }) {
  const [failed, setFailed] = useState(false);
  const resolved = normalizeAvatarUrl(url);

  if (resolved && !failed) {
    return (
      <div className="w-9 h-9 rounded-full border border-white/20 overflow-hidden bg-slate-900 shrink-0">
        <img
          src={resolved}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div className="w-9 h-9 rounded-full border border-white/20 bg-slate-800/90 flex items-center justify-center shrink-0 text-slate-400">
      <User className="w-4 h-4" />
    </div>
  );
}

function parseWholeNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  if (!/^\d+$/.test(trimmed)) return null;
  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return parsed;
}

export default function PaperTallyPanel({
  seats,
  candidates,
  publishedTallies,
  paperTallies,
  voters = {},
  candidateIndexMap = [],
  meta,
  onNotify,
}: PaperTallyPanelProps) {
  // Staged draft strings keyed by cand_id. Only modified candidates live in this map
  // so live updates from other devices show immediately for untouched candidates.
  const [draftInputs, setDraftInputs] = useState<Record<string, string>>({});
  const [justSubmittedSeatIds, setJustSubmittedSeatIds] = useState<Record<string, boolean>>({});
  const [allSubmittedFlash, setAllSubmittedFlash] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [confirmReconcile, setConfirmReconcile] = useState<boolean>(false);
  const [isReconciling, setIsReconciling] = useState<boolean>(false);

  const audit = useMemo(
    () =>
      auditPostalAndPaperTallies(
        candidates,
        seats,
        voters,
        candidateIndexMap,
        paperTallies,
        publishedTallies,
        meta
      ),
    [candidates, seats, voters, candidateIndexMap, paperTallies, publishedTallies, meta]
  );

  const hasAuditSources = candidateIndexMap.length > 0;

  const sortedSeats = useMemo(
    () => Object.values(seats).sort((a, b) => a.order - b.order),
    [seats]
  );

  const candidatesBySeat = useMemo(() => {
    const map: Record<string, Candidate[]> = {};
    Object.values(candidates).forEach((cand) => {
      if (!map[cand.seat_id]) map[cand.seat_id] = [];
      map[cand.seat_id].push(cand);
    });
    Object.keys(map).forEach((seatId) => {
      map[seatId].sort((a, b) => a.button_no - b.button_no);
    });
    return map;
  }, [candidates]);

  const getSavedPaper = (candId: string): number =>
    Math.max(0, Math.floor(Number(paperTallies[candId] || 0)));

  const getPublishedTotal = (candId: string): number =>
    Math.max(0, Math.floor(Number(publishedTallies[candId] || 0)));

  const getBaseVotes = (candId: string): number =>
    hasAuditSources
      ? Math.max(0, Math.floor(Number(audit.postalVotesByCandidate[candId] || 0)))
      : Math.max(0, getPublishedTotal(candId) - getSavedPaper(candId));

  const getInputRaw = (candId: string): string =>
    Object.prototype.hasOwnProperty.call(draftInputs, candId)
      ? draftInputs[candId]
      : String(getSavedPaper(candId));

  const setDraftValue = (candId: string, raw: string) => {
    const cleaned = raw.replace(/[^\d]/g, '');
    const savedStr = String(getSavedPaper(candId));
    setDraftInputs((prev) => {
      const next = { ...prev };
      if (cleaned === savedStr) {
        delete next[candId];
      } else {
        next[candId] = cleaned;
      }
      return next;
    });
  };

  const stepDraftValue = (candId: string, delta: number) => {
    const currentParsed = parseWholeNumber(getInputRaw(candId));
    const base = currentParsed !== null ? currentParsed : getSavedPaper(candId);
    const nextVal = Math.max(0, base + delta);
    setDraftValue(candId, String(nextVal));
  };

  const seatSummaries = useMemo(() => {
    return sortedSeats.map((seat) => {
      const seatCandidates = candidatesBySeat[seat.id] || [];
      let savedPaperSum = 0;
      let draftPaperSum = 0;
      let publishedSeatSum = 0;
      let dirtyCount = 0;
      let invalidCount = 0;
      const pendingUpdates: Record<string, number> = {};

      seatCandidates.forEach((cand) => {
        const savedPaper = getSavedPaper(cand.id);
        const pub = getPublishedTotal(cand.id);
        const raw = getInputRaw(cand.id);
        const parsed = parseWholeNumber(raw);

        savedPaperSum += savedPaper;
        publishedSeatSum += pub;

        if (Object.prototype.hasOwnProperty.call(draftInputs, cand.id)) {
          if (parsed === null) {
            invalidCount += 1;
            draftPaperSum += savedPaper;
          } else {
            draftPaperSum += parsed;
            if (parsed !== savedPaper) {
              dirtyCount += 1;
              pendingUpdates[cand.id] = parsed;
            }
          }
        } else {
          draftPaperSum += savedPaper;
        }
      });

      return {
        seat,
        seatCandidates,
        savedPaperSum,
        draftPaperSum,
        publishedSeatSum,
        dirtyCount,
        invalidCount,
        pendingUpdates,
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sortedSeats, candidatesBySeat, paperTallies, publishedTallies, draftInputs]);

  const totalSavedPaperVotes = useMemo(
    () => seatSummaries.reduce((sum, s) => sum + s.savedPaperSum, 0),
    [seatSummaries]
  );

  const dirtySeats = useMemo(
    () => seatSummaries.filter((s) => s.dirtyCount > 0),
    [seatSummaries]
  );

  const totalInvalidInputs = useMemo(
    () => seatSummaries.reduce((sum, s) => sum + s.invalidCount, 0),
    [seatSummaries]
  );

  const flashSeatSaved = (seatId: string) => {
    setJustSubmittedSeatIds((prev) => ({ ...prev, [seatId]: true }));
    window.setTimeout(() => {
      setJustSubmittedSeatIds((prev) => {
        const next = { ...prev };
        delete next[seatId];
        return next;
      });
    }, 2400);
  };

  const handleDiscardSeat = (seatId: string) => {
    const seatCandidates = candidatesBySeat[seatId] || [];
    setDraftInputs((prev) => {
      const next = { ...prev };
      seatCandidates.forEach((cand) => {
        delete next[cand.id];
      });
      return next;
    });
  };

  const handleDiscardAll = () => {
    setDraftInputs({});
  };

  const handleSubmitSeat = async (seatId: string) => {
    const summary = seatSummaries.find((s) => s.seat.id === seatId);
    if (!summary || isSubmitting) return;
    if (summary.invalidCount > 0) {
      onNotify?.(`Enter valid non-negative numbers for ${summary.seat.title}.`, 'error');
      return;
    }
    if (summary.dirtyCount === 0) return;

    setIsSubmitting(true);
    try {
      const result = await submitPaperTallyBatch(summary.pendingUpdates);
      if (!result.success) {
        onNotify?.(result.error || `Failed to update ${summary.seat.title}.`, 'error');
        return;
      }
      handleDiscardSeat(seatId);
      flashSeatSaved(seatId);
      const sign = result.netDelta > 0 ? `+${result.netDelta}` : `${result.netDelta}`;
      onNotify?.(
        `${summary.seat.title} updated live (${result.updatedCount} ${result.updatedCount === 1 ? 'candidate' : 'candidates'}, ${sign} paper votes).`,
        'success'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitAllSeats = async () => {
    if (isSubmitting) return;
    if (totalInvalidInputs > 0) {
      onNotify?.('Please fix blank or invalid candidate inputs before submitting all.', 'error');
      return;
    }
    if (dirtySeats.length === 0) return;

    const mergedUpdates: Record<string, number> = {};
    dirtySeats.forEach((summary) => {
      Object.assign(mergedUpdates, summary.pendingUpdates);
    });

    setIsSubmitting(true);
    try {
      const result = await submitPaperTallyBatch(mergedUpdates);
      if (!result.success) {
        onNotify?.(result.error || 'Failed to publish paper tallies.', 'error');
        return;
      }
      const updatedSeatIds = dirtySeats.map((s) => s.seat.id);
      setDraftInputs({});
      updatedSeatIds.forEach(flashSeatSaved);
      setAllSubmittedFlash(true);
      window.setTimeout(() => setAllSubmittedFlash(false), 2600);

      const sign = result.netDelta > 0 ? `+${result.netDelta}` : `${result.netDelta}`;
      onNotify?.(
        `Published ${updatedSeatIds.length} ${updatedSeatIds.length === 1 ? 'seat' : 'seats'} live (${result.updatedCount} candidates, ${sign} paper votes).`,
        'success'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReconcile = async () => {
    if (isReconciling) return;
    setIsReconciling(true);
    try {
      const res = await reconcileTotalsFromSources();
      setConfirmReconcile(false);
      if (!res.success) {
        onNotify?.(res.error || 'Failed to sync totals from Firebase.', 'error');
        return;
      }
      onNotify?.(
        res.repairedCount > 0
          ? `Synced ${res.repairedCount} ${res.repairedCount === 1 ? 'candidate' : 'candidates'} from paper_tallies + postal ballots.`
          : 'All totals already match paper_tallies + postal ballots.',
        'success'
      );
    } finally {
      setIsReconciling(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Batch Action Toolbar */}
      <div className="backdrop-blur-xl bg-white/[0.04] rounded-2xl border border-white/15 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="text-base sm:text-lg font-bold font-editorial text-white">
              Manual Paper Vote Batch Tally
            </h3>
            {dirtySeats.length > 0 ? (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#F2C14E]/15 text-[#F2C14E] border border-[#F2C14E]/40 font-tabular">
                {dirtySeats.length} {dirtySeats.length === 1 ? 'seat' : 'seats'} staged
              </span>
            ) : allSubmittedFlash ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                <Check className="w-3 h-3" />
                Published live
              </span>
            ) : (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white/[0.06] text-slate-300 border border-white/10">
                All seats synced
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400">
            Enter each candidate&apos;s exact paper-ballot count. Changes stay held locally until you submit a seat or all seats—postal votes stay untouched.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="px-3 py-2 rounded-xl bg-black/30 border border-white/10 text-xs">
            <span className="text-slate-400 mr-1.5">Saved Paper:</span>
            <span className="font-tabular font-bold text-white">{totalSavedPaperVotes}</span>
          </div>

          <button
            type="button"
            onClick={handleDiscardAll}
            disabled={Object.keys(draftInputs).length === 0}
            className="px-3.5 py-2.5 rounded-xl border border-white/15 bg-white/[0.05] hover:bg-white/[0.12] disabled:opacity-35 disabled:cursor-not-allowed text-xs font-semibold text-slate-200 transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Discard All</span>
          </button>

          <button
            type="button"
            onClick={handleSubmitAllSeats}
            disabled={dirtySeats.length === 0 || totalInvalidInputs > 0 || isSubmitting}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#C8372D] to-[#E87A3E] hover:brightness-110 disabled:opacity-35 disabled:cursor-not-allowed text-xs font-semibold text-white transition-all flex items-center gap-1.5 cursor-pointer border border-white/15"
          >
            {isSubmitting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            <span>
              {isSubmitting ? 'Saving...' : `Submit All Seats${dirtySeats.length > 0 ? ` (${dirtySeats.length})` : ''}`}
            </span>
          </button>
        </div>
      </div>

      {/* Tally Integrity Check & Safe Reconcile Strip */}
      {hasAuditSources && (
        <div
          className={`rounded-2xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            audit.inSync
              ? 'bg-emerald-500/[0.06] border-emerald-400/25 text-emerald-200'
              : 'bg-amber-500/[0.08] border-amber-400/40 text-amber-100'
          }`}
        >
          <div className="flex items-start sm:items-center gap-2.5 min-w-0">
            {audit.inSync ? (
              <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5 sm:mt-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5 sm:mt-0" />
            )}
            <div className="text-xs leading-snug">
              {audit.inSync ? (
                <span>
                  Totals verified: <strong className="text-white">published_tallies</strong> matches{' '}
                  <strong className="text-white">paper_tallies + {audit.totalPostalBallotsCast} postal ballots</strong>.
                </span>
              ) : (
                <span>
                  Detected <strong className="text-amber-300">{audit.drifts.length}</strong>{' '}
                  {audit.drifts.length === 1 ? 'candidate' : 'candidates'} where published totals differ from{' '}
                  <strong className="text-white">paper_tallies + decoded postal ballots</strong>
                  {audit.totalPostalBallotsCast !== audit.metaPostalBallotsCast
                    ? ` (postal voter count: ${audit.totalPostalBallotsCast} cast vs ${audit.metaPostalBallotsCast} in meta)`
                    : ''}
                  .
                </span>
              )}
            </div>
          </div>

          {!audit.inSync && (
            <div className="flex items-center gap-2 shrink-0">
              {confirmReconcile ? (
                <>
                  <button
                    type="button"
                    onClick={() => setConfirmReconcile(false)}
                    disabled={isReconciling}
                    className="px-3 py-1.5 rounded-lg border border-white/20 bg-white/[0.06] hover:bg-white/[0.12] text-[11px] font-semibold text-slate-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleReconcile}
                    disabled={isReconciling}
                    className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#0B0F17] text-[11px] font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {isReconciling ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                    <span>{isReconciling ? 'Syncing...' : 'Confirm Sync'}</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReconcile(true)}
                  className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                >
                  Sync Totals from Paper + Postal
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Seat Cards Grid */}
      {sortedSeats.length === 0 ? (
        <div className="backdrop-blur-md bg-white/[0.04] rounded-2xl border border-white/15 p-8 text-center text-sm text-slate-300">
          No seats configured yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 sm:gap-5">
          {seatSummaries.map(({
            seat,
            seatCandidates,
            savedPaperSum,
            draftPaperSum,
            publishedSeatSum,
            dirtyCount,
            invalidCount,
          }) => {
            const isDirty = dirtyCount > 0;
            const isJustSaved = Boolean(justSubmittedSeatIds[seat.id]);
            const seatDelta = draftPaperSum - savedPaperSum;
            const projectedSeatTotal = Math.max(0, publishedSeatSum + seatDelta);

            return (
              <div
                key={seat.id}
                className={`backdrop-blur-xl rounded-2xl border transition-colors duration-200 p-4 sm:p-5 flex flex-col gap-4 ${
                  isDirty
                    ? 'bg-white/[0.055] border-[#F2C14E]/60'
                    : isJustSaved
                      ? 'bg-white/[0.05] border-emerald-400/50'
                      : 'bg-white/[0.04] border-white/15 hover:border-white/25'
                }`}
              >
                {/* Seat Header */}
                <div className="flex items-start justify-between gap-3 pb-3 border-b border-white/10">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-tabular font-semibold uppercase tracking-wider text-slate-400">
                        Seat {seat.order}
                      </span>
                      {isDirty ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#F2C14E]/15 text-[#F2C14E] border border-[#F2C14E]/40">
                          {dirtyCount} pending
                        </span>
                      ) : isJustSaved ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                          <Check className="w-2.5 h-2.5" />
                          Updated live
                        </span>
                      ) : null}
                    </div>
                    <h4 className="text-lg font-bold font-editorial text-white tracking-tight truncate mt-0.5">
                      {seat.title}
                    </h4>
                  </div>

                  <div className="text-right shrink-0 space-y-0.5">
                    <p className="text-[11px] font-tabular text-slate-400">
                      Paper:{' '}
                      <span className="font-semibold text-slate-200">{savedPaperSum}</span>
                      {isDirty && (
                        <>
                          <span className="mx-1 text-slate-500">→</span>
                          <span className="font-bold text-[#F2C14E]">{draftPaperSum}</span>
                        </>
                      )}
                    </p>
                    <p className="text-[11px] font-tabular text-slate-400">
                      Live:{' '}
                      <span className="font-semibold text-white">{publishedSeatSum}</span>
                      {isDirty && (
                        <>
                          <span className="mx-1 text-slate-500">→</span>
                          <span className="font-bold text-emerald-300">{projectedSeatTotal}</span>
                        </>
                      )}
                    </p>
                  </div>
                </div>

                {/* Candidate Inputs */}
                {seatCandidates.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4 text-center">
                    No candidates registered for this seat.
                  </p>
                ) : (
                  <div className="space-y-2.5 flex-1">
                    {seatCandidates.map((cand) => {
                      const savedPaper = getSavedPaper(cand.id);
                      const baseVotes = getBaseVotes(cand.id);
                      const raw = getInputRaw(cand.id);
                      const parsed = parseWholeNumber(raw);
                      const isInvalid =
                        Object.prototype.hasOwnProperty.call(draftInputs, cand.id) &&
                        parsed === null;
                      const effectivePaper = parsed !== null ? parsed : savedPaper;
                      const delta = effectivePaper - savedPaper;
                      const isCandDirty = delta !== 0;
                      const projectedTotal = Math.max(0, baseVotes + effectivePaper);

                      return (
                        <div
                          key={cand.id}
                          className={`rounded-xl border p-2.5 sm:p-3 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                            isInvalid
                              ? 'bg-rose-500/10 border-rose-400/50'
                              : isCandDirty
                                ? 'bg-[#F2C14E]/[0.06] border-[#F2C14E]/45'
                                : 'bg-black/25 border-white/10'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="px-1.5 py-0.5 rounded-md bg-black/60 border border-white/15 text-[10px] font-tabular font-bold text-[#F2C14E] shrink-0">
                              #{cand.button_no}
                            </span>
                            <CompactAvatar url={cand.profile_image_url} name={cand.name} />
                            <div className="min-w-0">
                              <p className="text-xs sm:text-sm font-semibold text-white truncate">
                                {cand.name}
                              </p>
                              <p className="text-[10px] font-tabular text-slate-400">
                                {hasAuditSources ? 'Postal' : 'Postal/Base'}:{' '}
                                <span className="text-[#F9DC6C]">{baseVotes}</span>
                                <span className="mx-1.5 text-white/20">·</span>
                                Saved Paper: <span className="text-slate-200">{savedPaper}</span>
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                            {/* Stepper + Exact Paper Input */}
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => stepDraftValue(cand.id, -1)}
                                aria-label={`Decrease paper votes for ${cand.name}`}
                                className="w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/15 text-slate-200 flex items-center justify-center cursor-pointer transition-colors"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <input
                                type="text"
                                inputMode="numeric"
                                pattern="[0-9]*"
                                value={raw}
                                onChange={(e) => setDraftValue(cand.id, e.target.value)}
                                aria-label={`Paper votes for ${cand.name}`}
                                className="w-16 h-8 rounded-lg bg-black/50 border border-white/20 focus:border-[#F2C14E] focus:outline-none text-center text-sm font-tabular font-bold text-white"
                              />
                              <button
                                type="button"
                                onClick={() => stepDraftValue(cand.id, 1)}
                                aria-label={`Increase paper votes for ${cand.name}`}
                                className="w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/15 text-slate-200 flex items-center justify-center cursor-pointer transition-colors"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            {/* Projected Live Total Pill */}
                            <div className="min-w-[68px] text-right">
                              <p className="text-[10px] text-slate-400 leading-none mb-0.5">
                                {isInvalid ? (
                                  <span className="text-rose-300 font-semibold">Invalid</span>
                                ) : isCandDirty ? (
                                  <span className={delta > 0 ? 'text-emerald-300 font-semibold' : 'text-rose-300 font-semibold'}>
                                    {delta > 0 ? `+${delta}` : delta}
                                  </span>
                                ) : (
                                  'Total'
                                )}
                              </p>
                              <p className="text-sm font-tabular font-bold text-white leading-none">
                                {projectedTotal}
                              </p>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Per-Seat Footer Actions */}
                <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => handleDiscardSeat(seat.id)}
                    disabled={!isDirty && invalidCount === 0}
                    className="px-3 py-2 rounded-xl border border-white/15 bg-white/[0.04] hover:bg-white/[0.12] disabled:opacity-30 disabled:cursor-not-allowed text-xs font-semibold text-slate-300 hover:text-white transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Discard</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSubmitSeat(seat.id)}
                    disabled={!isDirty || invalidCount > 0 || isSubmitting}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#C8372D] to-[#E87A3E] hover:brightness-110 disabled:opacity-30 disabled:cursor-not-allowed text-xs font-semibold text-white transition-all flex items-center gap-1.5 cursor-pointer border border-white/15"
                  >
                    {isSubmitting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                    <span>{isSubmitting ? 'Saving...' : 'Submit Seat'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
