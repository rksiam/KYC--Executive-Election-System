import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';

export interface SeatFilmstripProps<T> {
  items: T[];
  activeIndex: number;
  onChangeIndex: (index: number) => void;
  keyExtractor: (item: T) => string;
  renderItem: (item: T, index: number, isActive: boolean) => React.ReactNode;
  getLabel?: (item: T, index: number) => string;
  variant?: 'results' | 'ballot';
  ariaLabel?: string;
}

export default function SeatFilmstrip<T>({
  items,
  activeIndex,
  onChangeIndex,
  keyExtractor,
  renderItem,
  getLabel,
  variant = 'results',
  ariaLabel = 'Seat carousel',
}: SeatFilmstripProps<T>) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);
  const dotsRef = useRef<HTMLDivElement | null>(null);
  const isProgrammaticRef = useRef<boolean>(false);
  const scrollTimeoutRef = useRef<number | null>(null);

  const [isScrubbing, setIsScrubbing] = useState<boolean>(false);
  const [scrubIndex, setScrubIndex] = useState<number>(activeIndex);

  const count = items.length;
  const safeIndex = Math.min(Math.max(activeIndex, 0), Math.max(0, count - 1));
  const safeScrubIndex = Math.min(Math.max(scrubIndex, 0), Math.max(0, count - 1));

  // Always mathematically center active slide on both mobile and desktop.
  const scrollToSlide = (targetIdx: number, behavior: ScrollBehavior = 'smooth') => {
    const container = scrollRef.current;
    const slide = slideRefs.current[targetIdx];
    if (!container || !slide) return;

    const targetLeft = slide.offsetLeft - (container.clientWidth - slide.offsetWidth) / 2;

    isProgrammaticRef.current = true;
    container.scrollTo({
      left: Math.max(0, targetLeft),
      behavior,
    });

    if (scrollTimeoutRef.current !== null) {
      window.clearTimeout(scrollTimeoutRef.current);
    }
    scrollTimeoutRef.current = window.setTimeout(() => {
      isProgrammaticRef.current = false;
    }, behavior === 'smooth' ? 420 : 80);
  };

  // Sync scroll position on initial mount or when item count changes
  useEffect(() => {
    if (count === 0) return;
    if (isProgrammaticRef.current) return;
    scrollToSlide(safeIndex, 'auto');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count]);

  useEffect(() => {
    return () => {
      if (scrollTimeoutRef.current !== null) {
        window.clearTimeout(scrollTimeoutRef.current);
      }
    };
  }, []);

  const handleScroll = () => {
    if (isProgrammaticRef.current) return;
    const container = scrollRef.current;
    if (!container || count === 0) return;

    const centerPos = container.scrollLeft + container.clientWidth / 2;

    let nearestIdx = safeIndex;
    let smallestDist = Infinity;

    slideRefs.current.forEach((slide, idx) => {
      if (!slide) return;
      const slideCenter = slide.offsetLeft + slide.offsetWidth / 2;
      const dist = Math.abs(slideCenter - centerPos);
      if (dist < smallestDist) {
        smallestDist = dist;
        nearestIdx = idx;
      }
    });

    if (nearestIdx !== safeIndex) {
      onChangeIndex(nearestIdx);
    }
  };

  const handleStep = (nextIdx: number, behavior: ScrollBehavior = 'smooth') => {
    const clamped = Math.min(Math.max(nextIdx, 0), count - 1);
    onChangeIndex(clamped);
    scrollToSlide(clamped, behavior);
  };

  const computeIndexFromPointer = (clientX: number): number => {
    const container = dotsRef.current;
    if (!container || count <= 1) return 0;
    const rect = container.getBoundingClientRect();
    const ratio = (clientX - rect.left) / Math.max(1, rect.width);
    const idx = Math.round(ratio * (count - 1));
    return Math.min(Math.max(idx, 0), count - 1);
  };

  const handleDotsPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (count <= 1) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unavailable
    }
    const targetIdx = computeIndexFromPointer(e.clientX);
    setIsScrubbing(true);
    setScrubIndex(targetIdx);
    handleStep(targetIdx, 'smooth');
  };

  const handleDotsPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isScrubbing) return;
    const targetIdx = computeIndexFromPointer(e.clientX);
    if (targetIdx !== safeScrubIndex) {
      setScrubIndex(targetIdx);
      handleStep(targetIdx, 'auto');
    }
  };

  const handleDotsPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isScrubbing) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    setIsScrubbing(false);
  };

  if (count === 0) return null;

  // Ballot cards stay wide with small symmetrical peeking neighbors on both sides.
  // Results bar cards are centered symmetrically on mobile and desktop.
  const slideWidthClass =
    variant === 'ballot'
      ? 'w-[86%] sm:w-[86%] md:w-[86%] lg:w-[88%]'
      : 'w-[84%] sm:w-[82%] md:w-[58%] lg:w-[52%]';

  const trackPaddingClass =
    variant === 'ballot'
      ? 'px-[7%] sm:px-[7%] md:px-[7%] lg:px-[6%]'
      : 'px-[8%] sm:px-[9%] md:px-[21%] lg:px-[24%]';

  const gapClass =
    variant === 'ballot'
      ? 'gap-2 sm:gap-3 md:gap-4'
      : 'gap-2.5 sm:gap-5 md:gap-6';

  const inactiveScaleClass =
    variant === 'ballot'
      ? 'opacity-45 scale-[0.96] hover:opacity-75 cursor-pointer'
      : 'opacity-45 scale-[0.95] md:scale-[0.93] hover:opacity-75 cursor-pointer';

  const activeLabelItem = items[isScrubbing ? safeScrubIndex : safeIndex];
  const activeScrubLabel =
    getLabel && activeLabelItem
      ? getLabel(activeLabelItem, isScrubbing ? safeScrubIndex : safeIndex)
      : `Seat ${(isScrubbing ? safeScrubIndex : safeIndex) + 1}`;

  return (
    <div className="space-y-3 w-full" role="region" aria-label={ariaLabel}>
      {/* Horizontal Snap Filmstrip Track — no dark side masks or harsh outer clip box */}
      <div className="relative -mx-4 sm:mx-0">
        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className={`flex items-stretch ${gapClass} overflow-x-auto snap-x snap-mandatory scrollbar-none py-1 ${trackPaddingClass}`}
        >
          {items.map((item, idx) => {
            const isActive = idx === safeIndex;
            return (
              <div
                key={keyExtractor(item)}
                ref={(el) => {
                  slideRefs.current[idx] = el;
                }}
                onClick={() => {
                  if (!isActive) {
                    handleStep(idx);
                  }
                }}
                className={`${slideWidthClass} shrink-0 snap-center transition-all duration-300 ease-out flex flex-col ${
                  isActive
                    ? 'opacity-100 scale-100 z-10'
                    : inactiveScaleClass
                }`}
              >
                <div className={isActive ? 'flex-1 flex flex-col' : 'flex-1 flex flex-col pointer-events-none'}>
                  {renderItem(item, idx, isActive)}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Desktop-only Filmstrip Previous / Next Arrows (hidden on mobile for pure swipe + dot scrubbing) */}
      {count > 1 && (
        <div className="hidden md:flex items-center justify-center gap-4 pt-1">
          <button
            type="button"
            onClick={() => handleStep(safeIndex - 1)}
            disabled={safeIndex === 0}
            aria-label="Previous seat"
            className="w-11 h-11 rounded-full backdrop-blur-md bg-white/[0.06] border border-white/20 text-white hover:bg-white/15 hover:border-[#F2C14E]/60 disabled:opacity-30 disabled:cursor-not-allowed transition-all flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2C14E]/60"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <span className="text-xs font-tabular font-semibold text-slate-300 min-w-[56px] text-center">
            {safeIndex + 1} / {count}
          </span>

          <button
            type="button"
            onClick={() => handleStep(safeIndex + 1)}
            disabled={safeIndex === count - 1}
            aria-label="Next seat"
            className="w-11 h-11 rounded-full backdrop-blur-md bg-white/[0.06] border border-white/20 text-white hover:bg-white/15 hover:border-[#F2C14E]/60 disabled:opacity-30 disabled:cursor-not-allowed transition-all flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2C14E]/60"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Mobile Interactive Sweepable Dot Navigation with Live Seat Name Pill */}
      {count > 1 && (
        <div className="flex md:hidden flex-col items-center relative pt-1">
          {/* Floating Seat Name Preview shown while sweeping across dots */}
          <div
            className={`absolute -top-9 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full backdrop-blur-xl bg-[#141821]/95 border border-[#F2C14E]/50 text-[11px] font-semibold text-white whitespace-nowrap pointer-events-none transition-all duration-150 shadow-[0_8px_24px_rgba(0,0,0,0.65)] z-30 ${
              isScrubbing ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-1.5 scale-95'
            }`}
            aria-hidden={!isScrubbing}
          >
            <span className="font-tabular text-[#F2C14E] mr-1.5">
              {(isScrubbing ? safeScrubIndex : safeIndex) + 1}/{count}
            </span>
            <span>{activeScrubLabel}</span>
          </div>

          <div
            ref={dotsRef}
            role="tablist"
            aria-label="Sweep dots to jump between seats"
            onPointerDown={handleDotsPointerDown}
            onPointerMove={handleDotsPointerMove}
            onPointerUp={handleDotsPointerEnd}
            onPointerCancel={handleDotsPointerEnd}
            className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-full touch-none select-none cursor-grab active:cursor-grabbing transition-colors ${
              isScrubbing
                ? 'bg-white/[0.10] border border-[#F2C14E]/40 backdrop-blur-md'
                : 'bg-white/[0.04] border border-white/10 backdrop-blur-md'
            }`}
          >
            {items.map((item, idx) => {
              const isCurrent = idx === (isScrubbing ? safeScrubIndex : safeIndex);
              return (
                <span
                  key={keyExtractor(item)}
                  role="tab"
                  aria-selected={isCurrent}
                  aria-label={getLabel ? getLabel(item, idx) : `Seat ${idx + 1}`}
                  className={`h-2 rounded-full transition-all duration-200 pointer-events-none ${
                    isCurrent
                      ? 'w-6 bg-[#F2C14E] shadow-[0_0_8px_rgba(242,193,78,0.6)]'
                      : 'w-2 bg-white/30'
                  }`}
                />
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
