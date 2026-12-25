import React, { useEffect, useState } from 'react';
import { User } from 'lucide-react';
import type { Candidate, Seat } from '../services/firebase';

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

function SeatCandidateAvatar({
  url,
  name,
  compact,
}: {
  url?: string;
  name: string;
  compact?: boolean;
}) {
  const [imgError, setImgError] = useState(false);
  const resolvedUrl = normalizeSeatDriveUrl(url);

  useEffect(() => {
    setImgError(false);
  }, [url]);

  const sizeClasses = compact
    ? 'w-9 h-9 ring-2'
    : 'w-11 h-11 ring-2';

  if (resolvedUrl && !imgError) {
    return (
      <div
        className={`${sizeClasses} rounded-full ring-white/20 border border-white/30 overflow-hidden bg-slate-900 shrink-0 shadow-lg flex items-center justify-center`}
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
      className={`${sizeClasses} rounded-full ring-white/20 border border-white/30 bg-slate-800/90 flex items-center justify-center shrink-0 shadow-lg text-slate-400`}
    >
      <User className={compact ? 'w-4 h-4' : 'w-5 h-5'} />
    </div>
  );
}

export interface SeatBarChartCardProps {
  seat: Seat;
  candidates: Record<string, Candidate>;
  publishedTallies: Record<string, number>;
  totalRegisteredVoters: number;
  onSelectCandidate: (cand: Candidate, votes: number) => void;
  compact?: boolean;
  floating?: boolean;
}

export default function SeatBarChartCard({
  seat,
  candidates,
  publishedTallies,
  totalRegisteredVoters,
  onSelectCandidate,
  compact = false,
  floating = false,
}: SeatBarChartCardProps) {
  const seatCandidates = Object.values(candidates).filter(
    (c) => c.seat_id === seat.id
  );
  const seatTotalVotes = seatCandidates.reduce(
    (sum, c) => sum + (publishedTallies[c.id] || 0),
    0
  );

  const sorted = [...seatCandidates].sort(
    (a, b) => (publishedTallies[b.id] || 0) - (publishedTallies[a.id] || 0)
  );

  // Preserve podium arrangement: 2nd on left, 1st in middle, 3rd on right, then others
  let podiumList = sorted;
  if (sorted.length >= 3) {
    podiumList = [sorted[1], sorted[0], sorted[2], ...sorted.slice(3)];
  } else if (sorted.length === 2) {
    podiumList = [sorted[1], sorted[0]];
  }

  const denominator = Math.max(0, totalRegisteredVoters);
  const trackHeightPx = compact ? 136 : 168;
  const avatarHeadroomPx = compact ? 48 : 56;
  const barWidthClass = compact ? 'w-10 sm:w-11' : 'w-12 sm:w-14';
  const topVotes = sorted.length > 0 ? publishedTallies[sorted[0].id] || 0 : 0;

  return (
    <div
      className={`${
        floating
          ? 'bg-transparent border-0 shadow-none backdrop-blur-none'
          : 'backdrop-blur-md bg-white/[0.04] border border-white/20 shadow-[0_8px_32px_0_rgba(0,0,0,0.36)]'
      } rounded-3xl ${
        compact ? 'p-4 sm:p-5 space-y-4' : 'p-6 sm:p-8 space-y-6'
      } relative overflow-visible flex flex-col justify-between h-full`}
    >
      {/* Soft ambient background halos floating directly over particles */}
      <div className={`absolute -top-10 -left-10 w-40 h-40 bg-[#C8372D]/20 rounded-full blur-3xl pointer-events-none ${floating ? 'opacity-65' : ''}`} />
      <div className={`absolute -bottom-10 -right-10 w-40 h-40 bg-amber-500/15 rounded-full blur-3xl pointer-events-none ${floating ? 'opacity-65' : ''}`} />

      <div className="relative z-10 flex flex-col h-full">
        {/* Centered Seat Name */}
        <div
          className={`text-center ${
            compact ? 'space-y-1 pb-3' : 'space-y-1.5 pb-4'
          } border-b border-white/10`}
        >
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Seat {seat.order}
          </span>
          <h4
            className={`${
              compact ? 'text-lg sm:text-xl' : 'text-2xl'
            } font-bold font-editorial text-white tracking-tight break-words line-clamp-2`}
          >
            {seat.title}
          </h4>
          <p className="text-xs font-tabular text-amber-400 font-semibold">
            {seatTotalVotes} Total Votes
            {denominator > 0 && (
              <span className="text-slate-400 font-normal">
                {' '}
                · / {denominator} voters
              </span>
            )}
          </p>
        </div>

        {/* Vertical Linear Bar Chart Race / Podium */}
        {seatCandidates.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-10">
            No candidates registered for this seat.
          </p>
        ) : (
          <div
            className={`flex items-end justify-center ${
              compact ? 'gap-2.5 sm:gap-3.5 pt-4 pb-2' : 'gap-4 sm:gap-8 pt-6 pb-3'
            } px-1 overflow-x-auto mt-auto`}
          >
            {podiumList.map((cand) => {
              const votes = publishedTallies[cand.id] || 0;
              const isLeader =
                topVotes > 0 && cand.id === sorted[0]?.id;

              // Linear scaling strictly relative to total registered voters:
              // e.g. 10 registered voters & 2 votes => exactly 20% of max bar height.
              const shareRatio =
                denominator > 0 ? Math.min(1, Math.max(0, votes / denominator)) : 0;
              const fillPct = shareRatio * 100;
              const fillHeightPx = Math.round(shareRatio * trackHeightPx);
              const displayPct =
                denominator > 0
                  ? `${Number((shareRatio * 100).toFixed(fillPct < 10 && fillPct > 0 ? 1 : 0))}%`
                  : '0%';
              const showCountInsideBar = fillHeightPx >= (compact ? 26 : 30);

              return (
                <button
                  type="button"
                  key={cand.id}
                  onClick={() => onSelectCandidate(cand, votes)}
                  title={`${cand.name} (#${cand.button_no}) — ${votes} vote${votes === 1 ? '' : 's'} (${displayPct} of ${denominator} voters)`}
                  className="flex flex-col items-center shrink-0 cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2C14E]/60 rounded-xl"
                >
                  {/* Full-height wrapper giving avatar headroom at 100% */}
                  <div
                    className="relative flex flex-col justify-end items-center"
                    style={{ height: `${trackHeightPx + avatarHeadroomPx}px` }}
                  >
                    {/* Fixed-height max track representing 100% of registered voters */}
                    <div
                      className={`relative ${barWidthClass} rounded-t-2xl bg-white/[0.035] border border-white/[0.10] border-b-white/25 overflow-hidden`}
                      style={{ height: `${trackHeightPx}px` }}
                    >
                      {/* Subtle 25 / 50 / 75% reference guide lines */}
                      <div className="absolute inset-x-0 bottom-[25%] border-t border-dashed border-white/[0.07] pointer-events-none" />
                      <div className="absolute inset-x-0 bottom-[50%] border-t border-dashed border-white/[0.09] pointer-events-none" />
                      <div className="absolute inset-x-0 bottom-[75%] border-t border-dashed border-white/[0.07] pointer-events-none" />

                      {/* Linear Filled Bar */}
                      <div
                        className={`absolute inset-x-0 bottom-0 rounded-t-xl transition-all duration-700 flex flex-col items-center justify-start ${
                          votes > 0 ? 'pt-1.5' : ''
                        } ${
                          isLeader
                            ? 'bg-gradient-to-t from-[#C8372D] via-rose-500 to-amber-400 shadow-[0_0_25px_rgba(200,55,45,0.55)] border-t border-white/70'
                            : votes > 0
                              ? 'bg-gradient-to-t from-slate-900 via-slate-700 to-slate-500 border-t border-white/30'
                              : 'bg-white/10'
                        }`}
                        style={{
                          height: votes > 0 ? `${fillPct}%` : '2px',
                        }}
                      >
                        {showCountInsideBar && (
                          <span
                            className={`${
                              compact ? 'text-[10px]' : 'text-[11px]'
                            } font-tabular font-bold text-white drop-shadow-md leading-none`}
                          >
                            {votes}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Riding Avatar (+ crisp vote badge when bar is too short to hold the number) */}
                    <div
                      className="absolute left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 transition-all duration-700 group-hover:scale-105 z-10 pointer-events-none"
                      style={{
                        bottom: `${Math.min(
                          trackHeightPx,
                          votes > 0 ? fillHeightPx : 2
                        ) + 6}px`,
                      }}
                    >
                      <SeatCandidateAvatar
                        url={cand.profile_image_url}
                        name={cand.name}
                        compact={compact}
                      />
                      {!showCountInsideBar && (
                        <span
                          className={`px-1.5 py-0.5 rounded-md text-[10px] font-tabular font-bold leading-none border shadow ${
                            votes > 0
                              ? isLeader
                                ? 'bg-[#C8372D]/90 text-white border-amber-300/60'
                                : 'bg-slate-900/90 text-white border-white/25'
                              : 'bg-black/70 text-slate-400 border-white/10'
                          }`}
                        >
                          {votes}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Ballot Number & Linear Share Below Track */}
                  <div className="mt-2 px-2 py-0.5 rounded-xl bg-black/60 backdrop-blur-md border border-white/20 text-[11px] font-tabular font-bold text-[#F2C14E] shadow-md">
                    #{cand.button_no}
                  </div>
                  <span className="mt-1 text-[10px] font-tabular text-slate-400 leading-none">
                    {displayPct}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
