import React, { useEffect, useRef } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';

export interface SeatFilmstripProps<T> {
  items: T[];
  activeIndex: number;
  onChangeIndex: (index: number) => void;
  keyExtractor: (item: T) => string;
  renderItem: (item: T, index: number, isActive: boolean) => React.ReactNode;
  variant?: 'results' | 'ballot';
  ariaLabel?: string;
}

export default function SeatFilmstrip<T>({
  items,
  activeIndex,
  onChangeIndex,
  keyExtractor,
  renderItem,
  variant = 'results',
  ariaLabel = 'Seat carousel',
}: SeatFilmstripProps<T>) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);
  const isProgrammaticRef = useRef<boolean>(false);
  const scrollTimeoutRef = useRef<number | null>(null);

  const count = items.length;
  const safeIndex = Math.min(Math.max(activeIndex, 0), Math.max(0, count - 1));

  // Center a specific slide smoothly inside the horizontal track
  const scrollToSlide = (targetIdx: number, behavior: ScrollBehavior = 'smooth') => {
    const container = scrollRef.current;
    const slide = slideRefs.current[targetIdx];
    if (!container || !slide) return;

    const targetLeft =
      slide.offsetLeft - (container.clientWidth - slide.offsetWidth) / 2;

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

  // Sync scroll position when parent changes activeIndex (or initial mount)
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

    const viewportCenter = container.scrollLeft + container.clientWidth / 2;
    let nearestIdx = safeIndex;
    let smallestDist = Infinity;

    slideRefs.current.forEach((slide, idx) => {
      if (!slide) return;
      const slideCenter = slide.offsetLeft + slide.offsetWidth / 2;
      const dist = Math.abs(slideCenter - viewportCenter);
      if (dist < smallestDist) {
        smallestDist = dist;
        nearestIdx = idx;
      }
    });

    if (nearestIdx !== safeIndex) {
      onChangeIndex(nearestIdx);
    }
  };

  const handleStep = (nextIdx: number) => {
    const clamped = Math.min(Math.max(nextIdx, 0), count - 1);
    onChangeIndex(clamped);
    scrollToSlide(clamped, 'smooth');
  };

  if (count === 0) return null;

  // Slide width + matching container horizontal padding so slide 0 and last slide
  // both center mathematically at every breakpoint while neighbors peek evenly.
  const slideWidthClass =
    variant === 'ballot'
      ? 'w-[90%] sm:w-[82%] md:w-[68%] lg:w-[62%]'
      : 'w-[88%] sm:w-[74%] md:w-[58%] lg:w-[52%]';

  const trackPaddingClass =
    variant === 'ballot'
      ? 'px-[5%] sm:px-[9%] md:px-[16%] lg:px-[19%]'
      : 'px-[6%] sm:px-[13%] md:px-[21%] lg:px-[24%]';

  return (
    <div className="space-y-4 w-full" role="region" aria-label={ariaLabel}>
      {/* Horizontal Snap Filmstrip Track — no dark side masks so cards float seamlessly */}
      <div className="relative overflow-hidden -mx-4 sm:mx-0">
        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className={`flex items-stretch gap-3 sm:gap-5 md:gap-6 overflow-x-auto snap-x snap-mandatory scrollbar-none py-2 ${trackPaddingClass}`}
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
                    : 'opacity-45 scale-[0.93] hover:opacity-70 cursor-pointer'
                }`}
              >
                <div className={isActive ? 'flex-1 flex flex-col' : 'flex-1 flex flex-col pointer-events-none md:pointer-events-none'}>
                  {renderItem(item, idx, isActive)}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Desktop-only Filmstrip Previous / Next Arrows (hidden on mobile for pure swipe) */}
      {count > 1 && (
        <div className="hidden md:flex items-center justify-center gap-4 pt-1">
          <button
            type="button"
            onClick={() => handleStep(safeIndex - 1)}
            disabled={safeIndex === 0}
            aria-label="Previous seat"
            className="w-11 h-11 rounded-full backdrop-blur-md bg-white/[0.06] border border-white/20 text-white hover:bg-white/15 hover:border-white/35 disabled:opacity-30 disabled:cursor-not-allowed transition-all flex items-center justify-center shadow-[0_8px_24px_rgba(0,0,0,0.4)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2C14E]/60"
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
            className="w-11 h-11 rounded-full backdrop-blur-md bg-white/[0.06] border border-white/20 text-white hover:bg-white/15 hover:border-white/35 disabled:opacity-30 disabled:cursor-not-allowed transition-all flex items-center justify-center shadow-[0_8px_24px_rgba(0,0,0,0.4)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2C14E]/60"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Mobile minimal position indicator dots (no arrows) */}
      {count > 1 && (
        <div className="flex md:hidden items-center justify-center gap-1.5 pt-0.5" aria-hidden="true">
          {items.map((item, idx) => (
            <span
              key={keyExtractor(item)}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                idx === safeIndex ? 'w-5 bg-[#F2C14E]' : 'w-1.5 bg-white/25'
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
