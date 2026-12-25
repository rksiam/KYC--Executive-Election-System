import React, { useEffect, useState } from 'react';
import { Maximize2, User, X } from 'lucide-react';
import type { Candidate, Seat } from '../services/firebase';

function resolveCandidatePhotoUrl(url?: string, size = 400): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;

  const fileIdMatch =
    trimmed.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/) ||
    trimmed.match(/drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/) ||
    trimmed.match(/drive\.google\.com\/uc\?(?:[^&]*&)*id=([a-zA-Z0-9_-]+)/) ||
    trimmed.match(/drive\.google\.com\/thumbnail\?(?:[^&]*&)*id=([a-zA-Z0-9_-]+)/);

  if (fileIdMatch && fileIdMatch[1]) {
    return `https://drive.google.com/thumbnail?id=${fileIdMatch[1]}&sz=w${size}`;
  }
  return trimmed;
}

function DirectoryAvatar({
  url,
  name,
  size = 'card',
}: {
  url?: string;
  name: string;
  size?: 'card' | 'modal';
}) {
  const [imgError, setImgError] = useState(false);
  const resolved = resolveCandidatePhotoUrl(url, size === 'modal' ? 600 : 400);

  useEffect(() => {
    setImgError(false);
  }, [url]);

  const boxClass =
    size === 'modal'
      ? 'w-28 h-28 sm:w-32 sm:h-32 ring-4'
      : 'w-16 h-16 sm:w-20 sm:h-20 ring-2 sm:ring-4';

  const iconClass =
    size === 'modal' ? 'w-12 h-12' : 'w-8 h-8 sm:w-10 sm:h-10';

  if (resolved && !imgError) {
    return (
      <div
        className={`${boxClass} rounded-full ring-white/15 border border-white/25 overflow-hidden bg-slate-900 shrink-0 shadow-lg flex items-center justify-center`}
      >
        <img
          src={resolved}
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
      className={`${boxClass} rounded-full ring-white/15 border border-white/25 bg-slate-800/90 flex items-center justify-center shrink-0 shadow-lg text-slate-400`}
    >
      <User className={iconClass} />
    </div>
  );
}

export interface CandidatesDirectoryViewProps {
  seats: Record<string, Seat>;
  candidates: Record<string, Candidate>;
}

export default function CandidatesDirectoryView({
  seats,
  candidates,
}: CandidatesDirectoryViewProps) {
  const sortedSeats = Object.values(seats).sort((a, b) => a.order - b.order);
  const totalCandidates = Object.keys(candidates).length;

  const [selectedCandidate, setSelectedCandidate] = useState<{
    cand: Candidate;
    seatTitle: string;
    seatOrder: number;
  } | null>(null);

  const [fullscreenPhoto, setFullscreenPhoto] = useState<{
    url: string;
    name: string;
    seatTitle: string;
    buttonNo: number;
  } | null>(null);

  const [lightboxImgError, setLightboxImgError] = useState(false);

  useEffect(() => {
    setLightboxImgError(false);
  }, [fullscreenPhoto?.url]);

  // Escape peels off the topmost overlay cleanly (lightbox first, then detail popup)
  useEffect(() => {
    if (!selectedCandidate && !fullscreenPhoto) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (fullscreenPhoto) {
          setFullscreenPhoto(null);
        } else {
          setSelectedCandidate(null);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedCandidate, fullscreenPhoto]);

  return (
    <div className="space-y-8">
      {/* Compact Directory Header */}
      <div className="backdrop-blur-md bg-white/[0.04] rounded-2xl border border-white/15 px-5 py-4 sm:px-6 sm:py-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold font-editorial text-white tracking-tight">
            সকল প্রার্থীগণ
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Tap any candidate to read full details, or tap their photo to view it full screen.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs font-tabular bg-black/25 px-3.5 py-2 rounded-xl border border-white/10">
          <span className="text-slate-300">
            <strong className="text-white">{sortedSeats.length}</strong> Seats
          </span>
          <span aria-hidden="true" className="text-white/20">·</span>
          <span className="text-slate-300">
            <strong className="text-[#F2C14E]">{totalCandidates}</strong> Candidates
          </span>
        </div>
      </div>

      {/* Seat-Grouped 2x2 (Mobile) / 3x3 (Laptop) Grids */}
      {sortedSeats.length === 0 ? (
        <div className="backdrop-blur-md bg-white/[0.04] rounded-3xl border border-white/15 p-10 text-center text-sm text-slate-300">
          No seats configured yet.
        </div>
      ) : (
        <div className="space-y-8">
          {sortedSeats.map((seat) => {
            const seatCandidates = Object.values(candidates)
              .filter((c) => c.seat_id === seat.id)
              .sort((a, b) => a.button_no - b.button_no);

            return (
              <section key={seat.id} className="space-y-4">
                <div className="flex items-baseline justify-between gap-3 border-b border-white/10 pb-2.5">
                  <div className="flex items-baseline gap-2.5 min-w-0">
                    <span className="text-[10px] font-bold font-tabular uppercase tracking-wider text-[#F2C14E] shrink-0">
                      Seat {seat.order}
                    </span>
                    <h3 className="text-lg sm:text-xl font-bold font-editorial text-white tracking-tight truncate">
                      {seat.title}
                    </h3>
                  </div>
                  <span className="text-xs font-tabular text-slate-400 shrink-0">
                    {seatCandidates.length} {seatCandidates.length === 1 ? 'Candidate' : 'Candidates'}
                  </span>
                </div>

                {seatCandidates.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4 px-2">
                    No candidates registered for this seat.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
                    {seatCandidates.map((cand) => (
                      <button
                        key={cand.id}
                        type="button"
                        onClick={() =>
                          setSelectedCandidate({
                            cand,
                            seatTitle: seat.title,
                            seatOrder: seat.order,
                          })
                        }
                        className="group relative p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl border border-white/15 backdrop-blur-md bg-white/[0.04] hover:bg-white/[0.08] hover:border-[#F2C14E]/60 transition-all duration-200 flex flex-col items-center justify-start text-center gap-2.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2C14E] active:scale-[0.98] overflow-hidden h-full"
                      >
                        {/* Ambient corner glow */}
                        <div className="absolute -top-10 -left-10 w-28 h-28 bg-amber-500/10 rounded-full blur-2xl pointer-events-none group-hover:bg-amber-500/20 transition-all" />
                        <div className="absolute -bottom-10 -right-10 w-28 h-28 bg-[#C8372D]/10 rounded-full blur-2xl pointer-events-none group-hover:bg-[#C8372D]/20 transition-all" />

                        {/* Ballot Number Badge */}
                        <div className="absolute top-2.5 left-2.5 sm:top-3 sm:left-3 z-10 px-2 py-0.5 rounded-lg bg-black/70 backdrop-blur-md border border-white/20 text-[10px] sm:text-xs font-tabular font-bold text-[#F2C14E]">
                          #{cand.button_no}
                        </div>

                        <div className="relative z-10 mt-3 sm:mt-2 shrink-0">
                          <DirectoryAvatar url={cand.profile_image_url} name={cand.name} size="card" />
                        </div>

                        <div className="relative z-10 space-y-1 w-full">
                          <h4 className="font-bold text-xs sm:text-sm md:text-base text-white leading-tight break-words line-clamp-2">
                            {cand.name}
                          </h4>
                          <p className="text-[10px] sm:text-[11px] font-medium text-amber-300/90 truncate">
                            {seat.title}
                          </p>
                          {cand.manifesto && (
                            <p className="text-[10px] sm:text-xs text-slate-300 leading-relaxed line-clamp-3 pt-0.5 break-words">
                              {cand.manifesto}
                            </p>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* Candidate Full Details Popup Modal */}
      {selectedCandidate && (
        <div
          className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setSelectedCandidate(null);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="candidate-detail-name"
            className="backdrop-blur-xl bg-[#141821]/95 rounded-3xl border border-white/20 max-w-md w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 shadow-[0_25px_60px_rgba(0,0,0,0.8)] relative text-white space-y-5"
          >
            <button
              type="button"
              onClick={() => setSelectedCandidate(null)}
              aria-label="Close candidate details"
              className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 flex items-center justify-center text-slate-300 hover:text-white transition-all cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2 pr-10 flex-wrap">
              <span className="inline-block px-3 py-1 rounded-xl bg-black/60 border border-white/20 text-xs font-tabular font-bold text-[#F2C14E]">
                Ballot #{selectedCandidate.cand.button_no}
              </span>
              <span className="inline-block px-3 py-1 rounded-xl bg-white/10 border border-white/15 text-xs font-medium text-slate-200">
                Seat {selectedCandidate.seatOrder} · {selectedCandidate.seatTitle}
              </span>
            </div>

            {/* Clickable Portrait -> Full-Screen Lightbox */}
            <div className="flex flex-col items-center gap-2 pt-1">
              {selectedCandidate.cand.profile_image_url ? (
                <button
                  type="button"
                  onClick={() => {
                    const highRes = resolveCandidatePhotoUrl(
                      selectedCandidate.cand.profile_image_url,
                      1200
                    );
                    if (highRes) {
                      setFullscreenPhoto({
                        url: highRes,
                        name: selectedCandidate.cand.name,
                        seatTitle: selectedCandidate.seatTitle,
                        buttonNo: selectedCandidate.cand.button_no,
                      });
                    }
                  }}
                  className="group relative rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2C14E] cursor-zoom-in"
                  title="Open profile photo in full screen"
                >
                  <DirectoryAvatar
                    url={selectedCandidate.cand.profile_image_url}
                    name={selectedCandidate.cand.name}
                    size="modal"
                  />
                  <span className="absolute bottom-1 right-1 w-8 h-8 rounded-full bg-black/80 border border-white/25 text-white flex items-center justify-center group-hover:bg-[#F2C14E] group-hover:text-black transition-colors shadow-lg">
                    <Maximize2 className="w-3.5 h-3.5" />
                  </span>
                </button>
              ) : (
                <DirectoryAvatar
                  url={undefined}
                  name={selectedCandidate.cand.name}
                  size="modal"
                />
              )}
              {selectedCandidate.cand.profile_image_url && (
                <span className="text-[10px] text-slate-400">
                  Tap photo to view full screen
                </span>
              )}
            </div>

            <div className="text-center space-y-2.5">
              <h3
                id="candidate-detail-name"
                className="text-xl sm:text-2xl font-bold font-editorial text-white tracking-tight"
              >
                {selectedCandidate.cand.name}
              </h3>

              {selectedCandidate.cand.manifesto ? (
                <div className="text-left bg-black/30 border border-white/10 rounded-2xl p-4 space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                    Manifesto &amp; Details
                  </p>
                  <p className="text-xs sm:text-sm text-slate-200 leading-relaxed whitespace-pre-line break-words">
                    {selectedCandidate.cand.manifesto}
                  </p>
                </div>
              ) : (
                <p className="text-xs text-slate-400">
                  No manifesto statement provided for this candidate.
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => setSelectedCandidate(null)}
              className="w-full py-3 bg-white text-black text-xs font-semibold rounded-xl hover:bg-slate-200 transition-colors cursor-pointer"
            >
              Close Details
            </button>
          </div>
        </div>
      )}

      {/* Full-Screen Profile Photo Lightbox */}
      {fullscreenPhoto && (
        <div
          className="fixed inset-0 bg-black/95 backdrop-blur-md z-[60] flex flex-col items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setFullscreenPhoto(null);
            }
          }}
        >
          <button
            type="button"
            onClick={() => setFullscreenPhoto(null)}
            aria-label="Close full-screen photo"
            className="fixed top-4 right-4 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 flex items-center justify-center text-white transition-all cursor-pointer z-[65]"
          >
            <X className="w-5 h-5" />
          </button>

          {!lightboxImgError ? (
            <img
              src={fullscreenPhoto.url}
              alt={fullscreenPhoto.name}
              referrerPolicy="no-referrer"
              onError={() => setLightboxImgError(true)}
              className="max-w-[92vw] max-h-[82vh] w-auto h-auto object-contain rounded-2xl border border-white/15 shadow-2xl"
            />
          ) : (
            <div className="w-40 h-40 rounded-full bg-slate-800 border border-white/20 flex items-center justify-center text-slate-400">
              <User className="w-16 h-16" />
            </div>
          )}

          <div className="mt-4 text-center space-y-0.5 px-4">
            <p className="text-sm sm:text-base font-bold font-editorial text-white">
              {fullscreenPhoto.name}
            </p>
            <p className="text-xs font-tabular text-slate-300">
              Ballot #{fullscreenPhoto.buttonNo} · {fullscreenPhoto.seatTitle}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
