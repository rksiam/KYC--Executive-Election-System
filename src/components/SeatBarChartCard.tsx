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

type AvatarSize = 'xxs' | 'xs' | 'sm' | 'md';

function SeatCandidateAvatar({
  url,
  name,
  size = 'md',
}: {
  url?: string;
  name: string;
  size?: AvatarSize;
}) {
  const [imgError, setImgError] = useState(false);
  const resolvedUrl = normalizeSeatDriveUrl(url);

  useEffect(() => {
    setImgError(false);
  }, [url]);

  const sizeClasses =
    size === 'xxs'
      ? 'w-6 h-6 sm:w-7 sm:h-7 ring-1'
      : size === 'xs'
        ? 'w-7 h-7 sm:w-8 sm:h-8 ring-1'
        : size === 'sm'
          ? 'w-9 h-9 ring-2'
          : 'w-11 h-11 ring-2';

  const iconClasses =
    size === 'xxs'
      ? 'w-3 h-3'
      : size === 'xs'
        ? 'w-3.5 h-3.5'
        : size === 'sm'
          ? 'w-4 h-4'
          : 'w-5 h-5';

  if (resolvedUrl && !imgError) {
    return (
      <div
        className={`${sizeClasses} rounded-full ring-white/20 border border-white/30 overflow-hidden bg-slate-900 shrink-0 shadow-md flex items-center justify-center`}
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
      className={`${sizeClasses} rounded-full ring-white/20 border border-white/30 bg-slate-800/90 flex items-center justify-center shrink-0 shadow-md text-slate-400`}
    >
      <User className={iconClasses} />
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

  const count = seatCandidates.length;
  const denominator = Math.max(0, totalRegisteredVoters);
  const topVotes = sorted.length > 0 ? publishedTallies[sorted[0].id] || 0 : 0;

  // Dynamic single-row scaling tiers with compact height for mobile & laptop viewports
  let trackHeightPx = compact ? 118 : 126;
  let avatarHeadroomPx = compact ? 44 : 48;
  let avatarSize: AvatarSize = compact ? 'sm' : 'md';
  let rowGapClass = compact ? 'gap-2.5 sm:gap-3.5' : 'gap-4 sm:gap-8';
  let barWidthClass = compact ? 'w-10 sm:w-11' : 'w-12 sm:w-14';
  let columnClass = 'shrink-0';
  let badgeClass = 'px-2 py-0.5 text-[11px]';
  let pctClass = 'text-[10px]';
  let minInsidePx = compact ? 24 : 26;

  if (count === 4) {
    trackHeightPx = compact ? 114 : 122;
    avatarHeadroomPx = compact ? 40 : 44;
    avatarSize = compact ? 'xs' : 'sm';
    rowGapClass = compact ? 'gap-1.5 sm:gap-2.5' : 'gap-2 sm:gap-4';
    barWidthClass = 'w-full max-w-[44px] sm:max-w-[52px]';
    columnClass = 'flex-1 min-w-0 max-w-[60px]';
    badgeClass = 'px-1.5 py-0.5 text-[10px]';
    pctClass = 'text-[9px] sm:text-[10px]';
    minInsidePx = 22;
  } else if (count === 5) {
    trackHeightPx = compact ? 110 : 118;
    avatarHeadroomPx = compact ? 36 : 40;
    avatarSize = 'xs';
    rowGapClass = compact ? 'gap-1 sm:gap-1.5' : 'gap-1.5 sm:gap-2.5';
    barWidthClass = 'w-full max-w-[36px] sm:max-w-[44px]';
    columnClass = 'flex-1 min-w-0 max-w-[50px]';
    badgeClass = 'px-1 py-0.5 text-[9px] sm:text-[10px]';
    pctClass = 'text-[9px]';
    minInsidePx = 20;
  } else if (count >= 6) {
    trackHeightPx = compact ? 106 : 112;
    avatarHeadroomPx = compact ? 34 : 36;
    avatarSize = 'xxs';
    rowGapClass = 'gap-1 sm:gap-1.5';
    barWidthClass = 'w-full max-w-[32px] sm:max-w-[38px]';
    columnClass = 'flex-1 min-w-0 max-w-[44px]';
    badgeClass = 'px-1 py-0.5 text-[8px] sm:text-[9px]';
    pctClass = 'text-[8px] sm:text-[9px]';
    minInsidePx = 19;
  }

  return (
    <div
      className={`backdrop-blur-md bg-white/[0.04] rounded-3xl transition-colors duration-200 ${
        floating
          ? 'border border-white/15 hover:border-[#F2C14E]/60 shadow-none'
          : 'border border-white/20 hover:border-[#F2C14E]/60 shadow-[0_8px_32px_0_rgba(0,0,0,0.36)]'
      } ${
        compact ? 'p-4 space-y-3' : 'p-4 sm:p-5 space-y-3'
      } relative overflow-hidden flex flex-col justify-between h-full`}
    >
      {/* Soft ambient background halos contained cleanly inside rounded border */}
      <div className="absolute -top-10 -left-10 w-36 h-36 bg-[#C8372D]/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-10 -right-10 w-36 h-36 bg-amber-500/15 rounded-full blur-3xl pointer-events-none" />

      <div className="relative z-10 flex flex-col h-full">
        {/* Centered Seat Name */}
        <div
          className={`text-center ${
            compact ? 'space-y-0.5 pb-2.5' : 'space-y-1 pb-2.5'
          } border-b border-white/10`}
        >
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Seat {seat.order}
          </span>
          <h4
            className={`${
              compact ? 'text-lg sm:text-xl' : 'text-lg sm:text-xl'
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

        {/* Vertical Linear Bar Chart Race / Podium — Always Fits Inside One Card Row */}
        {seatCandidates.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-8">
            No candidates registered for this seat.
          </p>
        ) : (
          <div
            className={`w-full flex items-end justify-center ${rowGapClass} ${
              compact ? 'pt-3 pb-0.5' : 'pt-3 pb-1'
            } mt-auto`}
          >
            {podiumList.map((cand) => {
              const votes = publishedTallies[cand.id] || 0;
              const isLeader =
                topVotes > 0 && cand.id === sorted[0]?.id;

              const shareRatio =
                denominator > 0 ? Math.min(1, Math.max(0, votes / denominator)) : 0;
              const fillPct = shareRatio * 100;
              const fillHeightPx = Math.round(shareRatio * trackHeightPx);
              const displayPct =
                denominator > 0
                  ? `${Number((shareRatio * 100).toFixed(fillPct < 10 && fillPct > 0 ? 1 : 0))}%`
                  : '0%';
              const showCountInsideBar = fillHeightPx >= minInsidePx;

              return (
                <button
                  type="button"
                  key={cand.id}
                  onClick={() => onSelectCandidate(cand, votes)}
                  title={`${cand.name} (#${cand.button_no}) — ${votes} vote${votes === 1 ? '' : 's'} (${displayPct} of ${denominator} voters)`}
                  className={`flex flex-col items-center ${columnClass} cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2C14E]/60 rounded-xl`}
                >
                  {/* Full-height wrapper giving avatar headroom at 100% */}
                  <div
                    className="relative w-full flex flex-col justify-end items-center"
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
                            ? 'bg-gradient-to-t from-[#C8372D] via-rose-500 to-amber-400 shadow-[0_0_20px_rgba(200,55,45,0.45)] border-t border-white/70'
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
                              count >= 6 ? 'text-[9px]' : compact ? 'text-[10px]' : 'text-[11px]'
                            } font-tabular font-bold text-white drop-shadow-md leading-none`}
                          >
                            {votes}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Riding Avatar (+ crisp vote badge when bar is too short to hold the number) */}
                    <div
                      className="absolute left-1/2 -translate-x-1/2 flex flex-col items-center gap-0.5 sm:gap-1 transition-all duration-700 group-hover:scale-105 z-10 pointer-events-none"
                      style={{
                        bottom: `${Math.min(
                          trackHeightPx,
                          votes > 0 ? fillHeightPx : 2
                        ) + 5}px`,
                      }}
                    >
                      <SeatCandidateAvatar
                        url={cand.profile_image_url}
                        name={cand.name}
                        size={avatarSize}
                      />
                      {!showCountInsideBar && (
                        <span
                          className={`px-1 sm:px-1.5 py-0.5 rounded-md ${
                            count >= 6 ? 'text-[8px] sm:text-[9px]' : 'text-[10px]'
                          } font-tabular font-bold leading-none border ${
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
                  <div className={`mt-2 rounded-xl bg-black/60 backdrop-blur-md border border-white/20 font-tabular font-bold text-[#F2C14E] leading-none whitespace-nowrap ${badgeClass}`}>
                    #{cand.button_no}
                  </div>
                  <span className={`mt-1 font-tabular text-slate-400 leading-none whitespace-nowrap ${pctClass}`}>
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
