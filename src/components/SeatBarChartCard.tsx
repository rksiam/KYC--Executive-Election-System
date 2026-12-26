import React, { useEffect, useState } from 'react';
import { Check, Download, Loader2, User } from 'lucide-react';
import type { Candidate, Seat } from '../services/firebase';
import { generateSeatResultPngBlob } from '../utils/seatResultCard';

function normalizeSeatDriveUrl(url?: string): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  const fileIdMatch =
    trimmed.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/) ||
    trimmed.match(/drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/) ||
    trimmed.match(/drive\.google\.com\/uc\?(?:[^&]*&)*id=([a-zA-Z0-9_-]+)/);
  if (fileIdMatch && fileIdMatch[1]) {
    return `https://drive.google.com/thumbnail?id=${fileIdMatch[1]}&sz=w400`;
  }
  return trimmed;
}

type AvatarSize = 'sm' | 'md';

// Metallic portrait border rings for top 3 slots (stars intentionally removed)
const MEDAL_RINGS = [
  'ring-2 ring-[#F2C14E] shadow-[0_0_10px_rgba(242,193,78,0.35)]', // Gold (1st)
  'ring-2 ring-slate-300 shadow-[0_0_8px_rgba(203,213,225,0.28)]', // Silver (2nd)
  'ring-2 ring-[#CD7F32] shadow-[0_0_8px_rgba(205,127,50,0.28)]', // Bronze (3rd)
];

function SeatCandidateAvatar({
  url,
  name,
  size = 'md',
  medalRing,
}: {
  url?: string;
  name: string;
  size?: AvatarSize;
  medalRing?: string;
}) {
  const [imgError, setImgError] = useState(false);
  const resolvedUrl = normalizeSeatDriveUrl(url);

  useEffect(() => {
    setImgError(false);
  }, [url]);

  const sizeClasses =
    size === 'sm' ? 'w-7 h-7 sm:w-8 sm:h-8' : 'w-8 h-8 sm:w-9 sm:h-9';
  const iconClasses = size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5';
  const ringClass = medalRing || 'ring-1 ring-white/25';

  if (resolvedUrl && !imgError) {
    return (
      <div
        className={`${sizeClasses} ${ringClass} rounded-full overflow-hidden bg-slate-900 shrink-0 shadow-md flex items-center justify-center`}
      >
        <img
          src={resolvedUrl}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`${sizeClasses} ${ringClass} rounded-full bg-slate-800/90 flex items-center justify-center shrink-0 shadow-md text-slate-400`}
    >
      <User className={iconClasses} />
    </div>
  );
}

export interface SeatBarChartCardProps {
  seat: Seat;
  candidates: Record<string, Candidate>;
  publishedTallies: Record<string, number>;
  postalVotesByCandidate?: Record<string, number>;
  paperTallies?: Record<string, number>;
  totalRegisteredVoters: number;
  onSelectCandidate: (cand: Candidate, votes: number) => void;
  compact?: boolean;
  floating?: boolean;
  isClosed?: boolean;
}

export default function SeatBarChartCard({
  seat,
  candidates,
  publishedTallies,
  postalVotesByCandidate = {},
  paperTallies,
  totalRegisteredVoters,
  onSelectCandidate,
  compact = false,
  floating = false,
  isClosed = false,
}: SeatBarChartCardProps) {
  const [downloadState, setDownloadState] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');

  const seatCandidates = Object.values(candidates).filter(
    (c) => c.seat_id === seat.id
  );
  const hasPaperSource = Boolean(paperTallies && Object.keys(paperTallies).length > 0);
  const getCandidateVotes = (candId: string) => {
    const rawPostal = Math.max(0, Number(postalVotesByCandidate[candId] || 0));
    const rawPaper = Math.max(0, Number(paperTallies?.[candId] || 0));
    const rawPublished = Math.max(0, Number(publishedTallies[candId] || 0));
    const postalVotes = hasPaperSource ? rawPostal : Math.min(rawPublished, rawPostal);
    const inPersonVotes = hasPaperSource ? rawPaper : Math.max(0, rawPublished - postalVotes);
    const totalVotes = hasPaperSource ? postalVotes + inPersonVotes : rawPublished;
    return { postalVotes, inPersonVotes, totalVotes };
  };

  const seatTotalVotes = seatCandidates.reduce(
    (sum, c) => sum + getCandidateVotes(c.id).totalVotes,
    0
  );

  const sorted = [...seatCandidates].sort(
    (a, b) => getCandidateVotes(b.id).totalVotes - getCandidateVotes(a.id).totalVotes
  );
  const rankMap = new Map<string, number>();
  sorted.forEach((c, idx) => rankMap.set(c.id, idx));

  // Preserve podium arrangement: 2nd left, 1st middle, 3rd right, rest after
  let podiumList = sorted;
  if (sorted.length >= 3) {
    podiumList = [sorted[1], sorted[0], sorted[2], ...sorted.slice(3)];
  } else if (sorted.length === 2) {
    podiumList = [sorted[1], sorted[0]];
  }

  const count = seatCandidates.length;
  const denominator = Math.max(0, totalRegisteredVoters);
  const canScroll = count > 2;

  // Slim editorial bar geometry — consistent across seats while allowing smooth horizontal slide when >2 candidates
  const trackHeightPx = compact ? 104 : 110;
  const avatarHeadroomPx = compact ? 62 : 66;
  const avatarSize: AvatarSize = count >= 4 ? 'sm' : compact ? 'sm' : 'md';
  const barWidthClass = count >= 5 ? 'w-6 sm:w-7' : 'w-7 sm:w-8';
  const rowGapClass = count >= 5 ? 'gap-2.5 sm:gap-3' : count >= 3 ? 'gap-3 sm:gap-4' : 'gap-6 sm:gap-8';
  const columnWidthClass = canScroll
    ? count >= 5
      ? 'w-[68px] shrink-0'
      : 'w-[76px] sm:w-[82px] shrink-0'
    : 'w-[104px] sm:w-[118px] shrink-0';
  const nameClass =
    count >= 5
      ? 'text-[8.5px] leading-[1.18]'
      : count >= 3
        ? 'text-[9px] sm:text-[9.5px] leading-[1.2]'
        : 'text-[10px] sm:text-[10.5px] leading-[1.22]';
  const segFontClass = count >= 5 ? 'text-[8.5px]' : 'text-[9px] sm:text-[9.5px]';
  const readoutClass = count >= 5 ? 'text-[8.5px]' : 'text-[9px] sm:text-[10px]';
  const minSegPx = 16;

  const handleDownloadResultCard = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (downloadState === 'loading') return;
    setDownloadState('loading');
    try {
      const blob = await generateSeatResultPngBlob({
        seat,
        candidates: seatCandidates,
        publishedTallies,
        postalVotesByCandidate,
        paperTallies,
        totalRegisteredVoters: denominator,
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `kyc-seat-${seat.order}-result.png`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      setDownloadState('done');
      window.setTimeout(() => setDownloadState('idle'), 2400);
    } catch {
      setDownloadState('error');
      window.setTimeout(() => setDownloadState('idle'), 2400);
    }
  };

  return (
    <div
      className={`backdrop-blur-md bg-[#0B101B]/80 rounded-3xl transition-colors duration-200 ${
        floating
          ? 'border border-white/14 hover:border-[#F9DC6C]/50 shadow-none'
          : 'border border-white/16 hover:border-[#F9DC6C]/50 shadow-[0_8px_32px_0_rgba(0,0,0,0.4)]'
      } ${
        compact ? 'p-3.5' : 'p-3 sm:p-4'
      } relative overflow-hidden flex flex-col justify-between h-full`}
    >
      {/* Subtle hairline top accent echoing the KYC logo middle gradient */}
      <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#C9531A]/75 via-[#F28C33]/85 to-[#F9DC6C]/80 pointer-events-none" />

      {/* Top-Right Download Seat Result Button (shown when election is CLOSED) */}
      {isClosed && (
        <button
          type="button"
          onClick={handleDownloadResultCard}
          disabled={downloadState === 'loading'}
          title="Download seat result card (PNG)"
          aria-label={`Download Seat ${seat.order} result card`}
          className="absolute top-3 right-3 z-20 w-8 h-8 rounded-xl bg-white/[0.07] hover:bg-white/[0.16] border border-white/18 hover:border-[#F9DC6C]/60 text-slate-200 hover:text-white flex items-center justify-center transition-all cursor-pointer disabled:opacity-60"
        >
          {downloadState === 'loading' ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#F9DC6C]" />
          ) : downloadState === 'done' ? (
            <Check className="w-3.5 h-3.5 text-emerald-300" />
          ) : (
            <Download className="w-3.5 h-3.5" />
          )}
        </button>
      )}

      <div className="relative z-10 flex flex-col h-full">
        {/* Clean Header Above Hairline Divider */}
        <div
          className={`text-center ${isClosed ? 'px-9' : 'px-2'} space-y-0.5 pb-2 border-b border-white/10`}
        >
          <span className="text-[10px] font-tabular font-bold uppercase tracking-[0.14em] text-[#F28C33]">
            Seat {seat.order}
          </span>
          <h4 className="text-base sm:text-lg font-bold font-editorial text-white tracking-tight break-words line-clamp-1">
            {seat.title}
          </h4>
          <p className="text-[11px] font-tabular text-[#F9DC6C] font-semibold leading-tight">
            {seatTotalVotes} Total Votes
            {denominator > 0 && (
              <span className="text-slate-400 font-normal">
                {' '}
                · / {denominator} voters
              </span>
            )}
          </p>
        </div>

        {/* Stacked Color Legend — Top-Right Directly Below Divider (zero collision with download button) */}
        <div className="flex justify-end pt-1.5 pb-0.5 pr-0.5">
          <div className="flex flex-col items-start gap-0.5 text-[9px] sm:text-[9.5px] text-slate-300 font-medium leading-none">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2 rounded-[2px] bg-gradient-to-r from-[#E3A018] to-[#F9DC6C] inline-block shrink-0" />
              <span>অনলাইন</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2 rounded-[2px] bg-gradient-to-r from-[#C9531A] to-[#F28C33] inline-block shrink-0" />
              <span>ব্যালট</span>
            </span> 
          </div>
        </div>

        {/* Vertical Slim Stacked Bars — Horizontally scrollable when >2 candidates so full names remain legible */}
        {seatCandidates.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-6 my-auto">
            No candidates registered for this seat.
          </p>
        ) : (
          <div className="w-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden mt-auto pt-1 pb-0.5">
            <div
              className={`min-w-full w-max mx-auto flex items-end justify-center ${rowGapClass} px-1`}
            >
              {podiumList.map((cand) => {
                const { totalVotes, postalVotes, inPersonVotes } = getCandidateVotes(cand.id);
                const rank = rankMap.get(cand.id) ?? 99;
                const medalRing = isClosed && rank >= 0 && rank < 3 ? MEDAL_RINGS[rank] : undefined;

                const shareRatio =
                  denominator > 0 ? Math.min(1, Math.max(0, totalVotes / denominator)) : 0;
                const displayPct =
                  denominator > 0
                    ? `${Number((shareRatio * 100).toFixed(shareRatio * 100 < 10 && totalVotes > 0 ? 1 : 0))}%`
                    : '0%';

                // Stacked pixel heights with minimum readable floor so each count stays strictly inside its own colored bar
                const targetTotalPx = totalVotes > 0 ? Math.round(shareRatio * trackHeightPx) : 0;
                let ipHeightPx = 0;
                let postalHeightPx = 0;

                if (totalVotes > 0) {
                  if (inPersonVotes > 0 && postalVotes > 0) {
                    ipHeightPx = Math.max(
                      minSegPx,
                      Math.round(targetTotalPx * (inPersonVotes / totalVotes))
                    );
                    postalHeightPx = Math.max(
                      minSegPx,
                      Math.round(targetTotalPx * (postalVotes / totalVotes))
                    );
                    if (ipHeightPx + postalHeightPx > trackHeightPx) {
                      const scale = trackHeightPx / (ipHeightPx + postalHeightPx);
                      ipHeightPx = Math.max(minSegPx, Math.floor(ipHeightPx * scale));
                      postalHeightPx = Math.max(minSegPx, trackHeightPx - ipHeightPx);
                    }
                  } else if (inPersonVotes > 0) {
                    ipHeightPx = Math.min(trackHeightPx, Math.max(minSegPx, targetTotalPx));
                  } else {
                    postalHeightPx = Math.min(trackHeightPx, Math.max(minSegPx, targetTotalPx));
                  }
                }

                const drawnTotalPx = ipHeightPx + postalHeightPx;

                return (
                  <button
                    type="button"
                    key={cand.id}
                    onClick={() => onSelectCandidate(cand, totalVotes)}
                    title={`${cand.name} (#${cand.button_no}) — ${totalVotes} total (${inPersonVotes} in-person, ${postalVotes} postal · ${displayPct})`}
                    className={`flex flex-col items-center ${columnWidthClass} cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F9DC6C]/60 rounded-xl`}
                  >
                    {/* Track + Top-Riding Full Name & Ringed Avatar (NO star, NO floating vote count) */}
                    <div
                      className="relative w-full flex flex-col justify-end items-center"
                      style={{ height: `${trackHeightPx + avatarHeadroomPx}px` }}
                    >
                      {/* Slim recessed bar track representing 100% of registered voters */}
                      <div
                        className={`relative ${barWidthClass} rounded-t-lg bg-white/[0.03] border border-white/[0.11] border-b-white/25 overflow-hidden flex flex-col justify-end`}
                        style={{ height: `${trackHeightPx}px` }}
                      >
                        {/* Subtle 25 / 50 / 75% guide lines */}
                        <div className="absolute inset-x-0 bottom-[25%] border-t border-dashed border-white/[0.07] pointer-events-none" />
                        <div className="absolute inset-x-0 bottom-[50%] border-t border-dashed border-white/[0.09] pointer-events-none" />
                        <div className="absolute inset-x-0 bottom-[75%] border-t border-dashed border-white/[0.07] pointer-events-none" />

                        {/* Top Colored Segment: Postal (KYC Logo Yellow Gradient) with dark charcoal count inside */}
                        {postalHeightPx > 0 && (
                          <div
                            className={`relative w-full rounded-t-md bg-gradient-to-t from-[#E3A018] to-[#F9DC6C] transition-all duration-700 flex items-center justify-center shrink-0 ${
                              ipHeightPx > 0 ? 'border-b border-[#0A0E17]/50' : ''
                            }`}
                            style={{ height: `${postalHeightPx}px` }}
                          >
                            <span
                              className={`${segFontClass} font-tabular font-extrabold text-[#1C1406] leading-none`}
                            >
                              {postalVotes}
                            </span>
                          </div>
                        )}

                        {/* Bottom Colored Segment: In-Person (KYC Logo Orange Gradient) with bold white count inside */}
                        {ipHeightPx > 0 && (
                          <div
                            className={`relative w-full bg-gradient-to-t from-[#C9531A] to-[#F28C33] transition-all duration-700 flex items-center justify-center shrink-0 ${
                              postalHeightPx === 0 ? 'rounded-t-md' : ''
                            }`}
                            style={{ height: `${ipHeightPx}px` }}
                          >
                            <span
                              className={`${segFontClass} font-tabular font-bold text-white leading-none`}
                            >
                              {inPersonVotes}
                            </span>
                          </div>
                        )}

                        {/* Zero-vote inline marker inside bottom of track */}
                        {totalVotes === 0 && (
                          <div className="w-full flex flex-col items-center justify-end pb-0.5">
                            <span className="text-[8.5px] font-tabular font-semibold text-slate-400 leading-none mb-0.5">
                              0
                            </span>
                            <div className="w-full h-[2px] bg-white/15" />
                          </div>
                        )}
                      </div>

                      {/* Riding Identity at Top: Full Wrapped Name + Metallic-Ringed Avatar (NO star) */}
                      <div
                        className="absolute left-1/2 -translate-x-1/2 w-full flex flex-col items-center gap-1 transition-all duration-700 group-hover:scale-105 z-10 pointer-events-none"
                        style={{
                          bottom: `${Math.min(trackHeightPx, drawnTotalPx) + 5}px`,
                        }}
                      >
                        <span
                          className={`${nameClass} font-semibold text-slate-100 text-center break-words w-full px-0.5 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]`}
                        >
                          {cand.name}
                        </span>
                        <SeatCandidateAvatar
                          url={cand.profile_image_url}
                          name={cand.name}
                          size={avatarSize}
                          medalRing={medalRing}
                        />
                      </div>
                    </div>

                    {/* Below Track: Ballot # (when open) + "total | pct%" Readout */}
                    {!isClosed && (
                      <div className="mt-1.5 px-1.5 py-0.5 rounded-md bg-black/55 border border-white/15 text-[8.5px] sm:text-[9px] font-tabular font-bold text-[#F9DC6C] leading-none whitespace-nowrap">
                        #{cand.button_no}
                      </div>
                    )}
                    <span
                      className={`${isClosed ? 'mt-1.5' : 'mt-1'} font-tabular leading-none whitespace-nowrap ${readoutClass}`}
                    >
                      <span className="font-bold text-white">{totalVotes}</span>
                      <span className="text-[#F9DC6C]/55 mx-1">|</span>
                      <span className="font-medium text-slate-300">{displayPct}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
