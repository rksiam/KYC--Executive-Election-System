/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  Shield, Users, Vote, Settings, Lock, CheckCircle2, AlertCircle, 
  RefreshCw, Award, Globe, Building2, Check, Download, ExternalLink, 
  ChevronRight, ArrowLeft, ArrowRight, Printer, Key, Database, X, Plus, Terminal, Edit2, Trash2, Sparkles, User, MessageCircle, MapPin, Phone, RotateCcw, Search, Filter, LayoutGrid, MoreVertical
} from 'lucide-react';
import StarryBackground from './components/StarryBackground';
import SeatBarChartCard from './components/SeatBarChartCard';
import SeatFilmstrip from './components/SeatFilmstrip';
import VoteCastedPhotocard, { generatePhotocardPngBlob, getCountryIsoCode } from './components/VoteCastedPhotocard';
import CandidatesDirectoryView from './components/CandidatesDirectoryView';
import PaperTallyPanel from './components/PaperTallyPanel';
import { generateAllResultsBoardPngBlob } from './utils/seatResultCard';
import { 
  getElectionMeta, getSeats, getCandidates, getPostalVoters, getInPersonVotes, getEvmPendingTallies,
  getPaperTallies, getLiveTallies, getPublishedTallies, getBoothSession, getCandidateIndexMap, castPostalBallot,
  authorizeNextEvmVoter, castBoothVote, toggleElectionStatus, forcePublish,
  addVoterRecord, updateVoterRecord, deleteVoterRecord, revokeVoterVote, revokeInPersonVote,
  generateVoterCredentials, updateTotalVoters, updateInPersonVotesCast, computePostalVotesByCandidate,
  addSeat, updateSeat, deleteSeat, addCandidate, updateCandidate, deleteCandidate,
  getFirebaseConfig, saveFirebaseConfig, syncLocalDataToRTDB,
  getConnectionStatus, addConnectionListener, resetElectionSystem, updateAdminSecurity,
  Seat, Candidate, CandidateIndexEntry, Voter, InPersonVote, ElectionMeta, BoothSession
} from './services/firebase';

function normalizeDriveImageUrl(url?: string): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;

  // Match Google Drive share links: /file/d/<ID>/..., ?id=<ID>, /d/<ID>
  const fileIdMatch =
    trimmed.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/) ||
    trimmed.match(/drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/) ||
    trimmed.match(/drive\.google\.com\/uc\?(?:[^&]*&)*id=([a-zA-Z0-9_-]+)/);

  if (fileIdMatch && fileIdMatch[1]) {
    return `https://drive.google.com/thumbnail?id=${fileIdMatch[1]}&sz=w400`;
  }
  return trimmed;
}

function buildWhatsAppInviteUrl(voter: Voter): string | null {
  const digits = (voter.voter_contact || '').replace(/[^\d]/g, '');
  if (digits.length < 7) return null;
  const directPostalUrl = typeof window !== 'undefined'
    ? `${window.location.origin}/postalballot`
    : 'https://executive-election-kyc.pages.dev/postalballot';
  const message = [
    `আসসালামুয়ালাইকুম সম্মানিত ভোটার, কালাইগোবিন্দপুর ইউথ ক্লাব কর্তৃক আয়োজিত "কার্যনির্বাহী পর্ষদ নির্বাচন ২০২৭" এ নিম্নবর্ণিত নির্দেশনা অনুসরণ করে আপনার মূল্যবান ভোটাধিকার প্রয়োগ করুন। `,
    ``,
    `ভোট প্রদানের নির্দেশনা:`,
    `১. নিচের লিংকে প্রবেশ করুন।`,
    `২. আপনার Voter ID ও PIN প্রদান করুন।`,
    `৩. পছন্দের প্রার্থীকে ভোট দিয়ে ভোট প্রদান সম্পন্ন করুন।`,
    `4. ভোট প্রদান শেষে প্রাপ্ত ফটোকার্ডটি শেয়ার করার মাধ্যমে অন্যকে ভোটপ্রদানে উদ্বুদ্ধ করুন।`,
    ``,
    `🔗 ভোট প্রদানের লিংক: https://executive-election-kyc.pages.dev/postalportal`,
    ``,
    `🆔 Voter ID: ${voter.id}`,
    ``,
    `🔐 PIN: ${voter.pin}`,
    ``,
    `বিঃদ্রঃ আপনার ব্যক্তিগত ভোটার আইডি এবং পিন অন্য কাউকে শেয়ার করা থেকে বিরত থাকুন, `,
    `      অনলাইনে ভোট প্রদানের সময়সীমা, বাংলাদেশ সময় দুপুর ১২ টা থেকে রাত ৭ঃ৩০ পর্যন্ত।`,
    `ধন্যবাদান্তে,`,
    `KYC নির্বাচন কমিশন।`
  ].join('\n');
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

function CandidateAvatar({ url, name, size = 'lg' }: { url?: string; name: string; size?: 'sm' | 'md' | 'lg' | 'responsive' }) {
  const [imgError, setImgError] = useState(false);
  const resolvedUrl = normalizeDriveImageUrl(url);

  useEffect(() => {
    setImgError(false);
  }, [url]);

  const sizeClasses =
    size === 'sm'
      ? 'w-11 h-11 ring-2'
      : size === 'responsive'
        ? 'w-12 h-12 sm:w-16 sm:h-16 lg:w-20 lg:h-20 ring-2 sm:ring-4'
        : 'w-20 h-20 sm:w-24 sm:h-24 ring-4';

  const iconClasses =
    size === 'sm'
      ? 'w-5 h-5'
      : size === 'responsive'
        ? 'w-6 h-6 sm:w-8 sm:h-8 lg:w-10 lg:h-10'
        : 'w-10 h-10 sm:w-12 sm:h-12';

  if (resolvedUrl && !imgError) {
    return (
      <div className={`${sizeClasses} rounded-full ring-white/15 border border-white/25 overflow-hidden bg-slate-900 shrink-0 shadow-lg flex items-center justify-center`}>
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
    <div className={`${sizeClasses} rounded-full ring-white/15 border border-white/25 bg-slate-800/90 flex items-center justify-center shrink-0 shadow-lg text-slate-400`}>
      <User className={iconClasses} />
    </div>
  );
}

function getCountryFlagEmoji(country?: string): string {
  if (!country) return '🇧🇩';
  const c = country.trim().toLowerCase();
  if (c.includes('united kingdom') || c.includes('uk') || c.includes('britain') || c.includes('england') || c.includes('scotland')) return '🇬🇧';
  if (c.includes('united states') || c.includes('usa') || c.includes('america')) return '🇺🇸';
  if (c.includes('united arab emirates') || c.includes('uae') || c.includes('dubai')) return '🇦🇪';
  if (c.includes('saudi')) return '🇸🇦';
  if (c.includes('singapore')) return '🇸🇬';
  if (c.includes('canada')) return '🇨🇦';
  if (c.includes('qatar')) return '🇶🇦';
  if (c.includes('oman')) return '🇴🇲';
  if (c.includes('kuwait')) return '🇰🇼';
  if (c.includes('bahrain')) return '🇧🇭';
  if (c.includes('malaysia')) return '🇲🇾';
  if (c.includes('italy') || c.includes('italia')) return '🇮🇹';
  if (c.includes('australia')) return '🇦🇺';
  if (c.includes('germany') || c.includes('deutschland')) return '🇩🇪';
  if (c.includes('france')) return '🇫🇷';
  if (c.includes('spain')) return '🇪🇸';
  if (c.includes('portugal')) return '🇵🇹';
  if (c.includes('netherlands') || c.includes('holland')) return '🇳🇱';
  if (c.includes('switzerland')) return '🇨🇭';
  if (c.includes('sweden')) return '🇸🇪';
  if (c.includes('norway')) return '🇳🇴';
  if (c.includes('finland')) return '🇫🇮';
  if (c.includes('denmark')) return '🇩🇰';
  if (c.includes('ireland')) return '🇮🇪';
  if (c.includes('hungary')) return '🇭🇺';
  if (c.includes('japan')) return '🇯🇵';
  if (c.includes('korea')) return '🇰🇷';
  if (c.includes('india')) return '🇮🇳';
  if (c.includes('pakistan')) return '🇵🇰';
  if (c.includes('uganda')) return '🇺🇬';
  if (c.includes('bangladesh')) return '🇧🇩';
  return '🇧🇩'; // Fallback Bangladeshi Flag for all
}

const POSTAL_COUNTRY_PRESETS: Array<{ name: string; dialCode: string }> = [
  { name: 'Saudi Arabia', dialCode: '+966' },
  { name: 'Bangladesh', dialCode: '+880' },
  { name: 'Japan', dialCode: '+81' },
  { name: 'Malaysia', dialCode: '+60' },
  { name: 'Hungary', dialCode: '+36' },
  { name: 'Italy', dialCode: '+39' },
  { name: 'Qatar', dialCode: '+974' },
  { name: 'Bahrain', dialCode: '+973' },
];

function applyDialCodeToContact(currentContact: string, selectedCountry: string): string {
  const trimmed = currentContact.trim();
  const knownCodes = [...POSTAL_COUNTRY_PRESETS.map(p => p.dialCode)].sort((a, b) => b.length - a.length);

  // Strip any previously matched preset prefix so switching countries never duplicates codes
  let localPart = trimmed;
  for (const code of knownCodes) {
    if (trimmed.startsWith(code)) {
      localPart = trimmed.slice(code.length).trim();
      break;
    }
  }

  if (selectedCountry === 'Others') {
    if (!localPart) return '+';
    return localPart.startsWith('+') ? localPart : `+${localPart}`;
  }

  const preset = POSTAL_COUNTRY_PRESETS.find(p => p.name === selectedCountry);
  if (!preset) return currentContact;

  if (localPart === '+') localPart = '';
  return localPart ? `${preset.dialCode} ${localPart}` : `${preset.dialCode} `;
}

function resolveCountryPresetChoice(country?: string): { choice: string; custom: string } {
  const trimmed = (country || '').trim();
  if (!trimmed) return { choice: '', custom: '' };
  const matched = POSTAL_COUNTRY_PRESETS.find(p => p.name.toLowerCase() === trimmed.toLowerCase());
  if (matched) return { choice: matched.name, custom: '' };
  return { choice: 'Others', custom: trimmed };
}

function VoterAvatar({ voter, size = 'md' }: { voter: Voter; size?: 'sm' | 'md' | 'lg' }) {
  const [imgError, setImgError] = useState(false);
  const resolvedUrl = normalizeDriveImageUrl(voter.pr_url);

  useEffect(() => {
    setImgError(false);
  }, [voter.pr_url]);

  const sizeClasses =
    size === 'sm'
      ? 'w-8 h-8 text-[11px] ring-1'
      : size === 'md'
        ? 'w-14 h-14 sm:w-16 sm:h-16 text-sm ring-2'
        : 'w-20 h-20 text-base ring-4';

  const initials = voter.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(p => p[0].toUpperCase())
    .join('') || 'V';

  if (resolvedUrl && !imgError) {
    return (
      <div className={`${sizeClasses} rounded-full ring-white/20 border border-white/25 overflow-hidden bg-slate-900 shrink-0 shadow-xl flex items-center justify-center`}>
        <img
          src={resolvedUrl}
          alt={voter.name}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div className={`${sizeClasses} rounded-full ring-white/20 border border-amber-400/40 bg-gradient-to-br from-amber-500/25 via-orange-500/20 to-black/40 flex items-center justify-center shrink-0 shadow-xl text-amber-200 font-bold select-none`}>
      {initials}
    </div>
  );
}


function CompactTallyBadge({
  pendingEvmCount,
  variant = 'desktop',
}: {
  pendingEvmCount: number;
  variant?: 'mobile' | 'desktop';
}) {
  const clampedPending = Math.max(0, Math.min(2, Math.floor(pendingEvmCount || 0)));
  const nextRevealIn = 3 - clampedPending;
  const progressRatio = clampedPending;

  if (variant === 'mobile') {
    return (
      <div
        className="flex flex-col items-end gap-1 px-2.5 py-1.5 rounded-xl backdrop-blur-md bg-white/[0.06] border border-white/15 shrink-0"
        title={`Next EVM batch reveal in ${nextRevealIn} ${nextRevealIn === 1 ? 'vote' : 'votes'}`}
      >
        <div className="flex items-center gap-1.5 leading-none">
          <span className="text-[9px] font-medium text-slate-300">Reveal</span>
          <span className="text-[11px] font-bold font-tabular text-[#F2C14E]">{nextRevealIn}</span>
        </div>
        <div className="flex items-center gap-1 w-12">
          {[1, 2, 3].map((seg) => (
            <div
              key={seg}
              className={`h-1 flex-1 rounded-full transition-all ${
                seg <= progressRatio ? 'bg-[#F2C14E] shadow-[0_0_6px_#F2C14E]' : 'bg-white/15'
              }`}
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="backdrop-blur-md bg-white/[0.06] px-3 py-2 rounded-xl border border-white/15 flex flex-col gap-1.5 shrink-0">
      <div className="flex items-center justify-between gap-4 text-[10px] leading-none">
        <span className="text-slate-300 whitespace-nowrap">Next tally reveal in:</span>
        <span className="font-bold font-tabular text-[#F2C14E] whitespace-nowrap">
          {nextRevealIn} {nextRevealIn === 1 ? 'Vote' : 'Votes'}
        </span>
      </div>
      <div className="flex items-center gap-1 w-full">
        {[1, 2, 3].map((seg) => (
          <div
            key={seg}
            className={`h-1.5 flex-1 rounded-sm transition-all ${
              seg <= progressRatio ? 'bg-[#F2C14E] shadow-[0_0_8px_#F2C14E]' : 'bg-white/15'
            }`}
          />
        ))}
      </div>
    </div>
  );
}


function SectionSeatBallot({
  sortedSeats,
  candidates,
  selections,
  onSelect,
  currentSeatIndex,
  onChangeSeatIndex,
  onFinish,
  finishLabel,
}: {
  sortedSeats: Seat[];
  candidates: Record<string, Candidate>;
  selections: Record<string, string>;
  onSelect: (seatId: string, candId: string) => void;
  currentSeatIndex: number;
  onChangeSeatIndex: (idx: number) => void;
  onFinish: () => void;
  finishLabel: string;
}) {
  if (sortedSeats.length === 0) {
    return (
      <div className="backdrop-blur-md bg-white/[0.04] rounded-3xl border border-white/20 p-8 text-center text-sm text-slate-300 shadow-[0_8px_32px_0_rgba(0,0,0,0.36)]">
        No seats configured for voting.
      </div>
    );
  }

  const allSelected = sortedSeats.every(seat => Boolean(selections[seat.id]));
  const selectedCount = sortedSeats.filter(seat => Boolean(selections[seat.id])).length;
  const remainingCount = sortedSeats.length - selectedCount;

  return (
    <SeatFilmstrip
      items={sortedSeats}
      activeIndex={currentSeatIndex}
      onChangeIndex={onChangeSeatIndex}
      keyExtractor={(seat) => seat.id}
      variant="ballot"
      ariaLabel="Ballot seats"
      getLabel={(seat) => seat.title}
      renderItem={(seat, idx) => {
        const seatCandidates = Object.values(candidates)
          .filter(c => c.seat_id === seat.id)
          .sort((a, b) => a.button_no - b.button_no);
        const selectedCandId = selections[seat.id];
        const isLastSeat = idx === sortedSeats.length - 1;

        // Always 2 cols on mobile (2x2 layout); 3 cols on desktop for 5+ candidates
        const gridColsClass =
          seatCandidates.length <= 4
            ? 'grid-cols-2'
            : 'grid-cols-2 lg:grid-cols-3';

        return (
          <div className="backdrop-blur-xl bg-white/[0.04] rounded-3xl border border-white/15 hover:border-[#F2C14E]/60 transition-colors duration-200 p-3 sm:p-4 md:p-5 space-y-3 sm:space-y-3.5 h-full flex flex-col justify-start">
            {/* Seat Name Centered in the Middle */}
            <div className="text-center space-y-0.5 pb-2 sm:pb-2.5 border-b border-white/10">
              <div className="flex items-center justify-center gap-2 text-[11px] sm:text-xs font-tabular text-slate-400">
                <span>Seat {idx + 1} of {sortedSeats.length}</span>
                {selectedCandId && (
                  <>
                    <span aria-hidden="true" className="text-white/25">·</span>
                    <span className="text-emerald-300 font-semibold">Selected</span>
                  </>
                )}
              </div>
              <h3 className="text-lg sm:text-xl md:text-2xl font-bold font-editorial text-white tracking-tight break-words">
                {seat.title}
              </h3>
            </div>

            {/* Adaptive Candidate Grid Anchored at Top-Left */}
            {seatCandidates.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-8">No candidates registered for this seat.</p>
            ) : (
              <div className={`grid ${gridColsClass} gap-2 sm:gap-3 lg:gap-3.5 w-full content-start items-start justify-items-start`}>
                {seatCandidates.map(cand => {
                  const isSelected = selectedCandId === cand.id;
                  return (
                    <button
                      type="button"
                      key={cand.id}
                      onClick={() => onSelect(seat.id, cand.id)}
                      className={`group relative p-2.5 sm:p-3.5 lg:p-4 rounded-2xl sm:rounded-3xl border text-center transition-all duration-200 flex flex-col items-center justify-start gap-1.5 sm:gap-2 min-h-[142px] sm:min-h-[168px] h-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2C14E] active:scale-95 overflow-hidden w-full ${
                        isSelected
                          ? 'border-[#C8372D] ring-2 ring-[#C8372D]/60 bg-[#C8372D]/20'
                          : 'border-white/15 backdrop-blur-xl bg-white/[0.04] hover:bg-white/[0.08] hover:border-[#F2C14E]/60'
                      }`}
                    >
                      {/* Glowing ambient background blob */}
                      <div className="absolute -top-12 -left-12 w-24 sm:w-32 h-24 sm:h-32 bg-amber-500/10 rounded-full blur-2xl pointer-events-none group-hover:bg-amber-500/25 transition-all" />
                      <div className="absolute -bottom-12 -right-12 w-24 sm:w-32 h-24 sm:h-32 bg-rose-500/10 rounded-full blur-2xl pointer-events-none group-hover:bg-rose-500/25 transition-all" />

                      {/* Top-Left Ballot Number Badge */}
                      <div className="absolute top-2 left-2 sm:top-2.5 sm:left-2.5 z-10 px-2 py-0.5 sm:px-2.5 sm:py-0.5 rounded-lg sm:rounded-xl bg-black/70 backdrop-blur-md border border-white/20 text-[10px] sm:text-xs font-tabular font-bold text-[#F2C14E]">
                        {cand.button_no}
                      </div>

                      {/* Top-Right Selection Checkmark */}
                      {isSelected && (
                        <div className="absolute top-2 right-2 sm:top-2.5 sm:right-2.5 z-10 w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-[#C8372D] text-white flex items-center justify-center">
                          <Check className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                        </div>
                      )}

                      <div className="relative z-15 mt-1.5 sm:mt-1 shrink-0">
                        <CandidateAvatar url={cand.profile_image_url} name={cand.name} size="responsive" />
                      </div>

                      <div className="space-y-1 w-full relative z-15">
                        <h4 className="font-bold text-xs sm:text-sm md:text-base text-white leading-tight tracking-tight break-words line-clamp-2 px-0.5">
                          {cand.name}
                        </h4>
                        {cand.manifesto && (
                          <p className="text-[10px] sm:text-xs text-slate-300 leading-snug line-clamp-3 sm:line-clamp-4 px-0.5 break-words">
                            {cand.manifesto}
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Final Seat Review / Submit Action */}
            {isLastSeat && (
              <div className="mt-auto pt-3 border-t border-white/10 flex flex-col items-center gap-2">
                <button
                  type="button"
                  disabled={!allSelected}
                  onClick={onFinish}
                  className={`w-full sm:w-auto sm:min-w-[220px] px-6 py-3 rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center justify-center gap-2 min-h-[44px] ${
                    allSelected
                      ? 'bg-emerald-600 text-white hover:bg-emerald-500 cursor-pointer shadow-[0_10px_28px_rgba(16,185,129,0.35)]'
                      : 'bg-white/10 text-slate-400 cursor-not-allowed border border-white/15'
                  }`}
                >
                  <span>{finishLabel}</span>
                  <Check className="w-4 h-4" />
                </button>
                {!allSelected && (
                  <p className="text-[11px] font-tabular text-amber-300/90 text-center">
                    {remainingCount} {remainingCount === 1 ? 'seat' : 'seats'} left to select — swipe back to complete
                  </p>
                )}
              </div>
            )}
          </div>
        );
      }}
    />
  );
}

function parseInitialTab(): 'results' | 'candidates' | 'allresults' | 'postal' | 'admin' {
  if (typeof window === 'undefined') return 'results';
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  if (path.includes('allresults') || path.includes('all-results') || hash.includes('allresults') || hash.includes('all-results')) {
    return 'allresults';
  }
  if (path.includes('candidates') || hash.includes('candidates')) {
    return 'candidates';
  }
  if (path.includes('postal') || hash.includes('postal')) {
    return 'postal';
  }
  if (path.includes('admin') || hash.includes('admin')) {
    return 'admin';
  }
  return 'results';
}

export default function App() {
  const [activeTab, setActiveTab] = useState<'results' | 'candidates' | 'allresults' | 'postal' | 'admin'>(parseInitialTab);
  const [meta, setMeta] = useState<ElectionMeta>(getElectionMeta());
  const [seats, setSeats] = useState<Record<string, Seat>>(getSeats());
  const [candidates, setCandidates] = useState<Record<string, Candidate>>(getCandidates());
  const [voters, setVoters] = useState<Record<string, Voter>>(getPostalVoters());
  const [inPersonVotes, setInPersonVotes] = useState<Record<string, InPersonVote>>(getInPersonVotes());
  const [evmPendingTallies, setEvmPendingTallies] = useState<Record<string, number>>(getEvmPendingTallies());
  const [paperTallies, setPaperTallies] = useState<Record<string, number>>(getPaperTallies());
  const [liveTallies, setLiveTallies] = useState<Record<string, number>>(getLiveTallies());
  const [publishedTallies, setPublishedTallies] = useState<Record<string, number>>(getPublishedTallies());
  const [candidateIndexMap, setCandidateIndexMap] = useState<CandidateIndexEntry[]>(getCandidateIndexMap());
  const [boothSession, setBoothSessionState] = useState<BoothSession>(getBoothSession());

  const [showConfigModal, setShowConfigModal] = useState<boolean>(false);
  const [firebaseConfigInput, setFirebaseConfigInput] = useState(getFirebaseConfig());
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const mobileMenuRef = useRef<HTMLDivElement | null>(null);

  const handleTabChange = (newTab: 'results' | 'candidates' | 'allresults' | 'postal' | 'admin', pushHistory = true) => {
    setActiveTab(newTab);
    setMobileMenuOpen(false);
    if (pushHistory && typeof window !== 'undefined') {
      const targetPath =
        newTab === 'candidates'
          ? '/candidates'
          : newTab === 'allresults'
            ? '/allresults'
            : newTab === 'postal'
              ? '/postalballot'
              : newTab === 'admin'
                ? '/admin'
                : '/';
      if (window.location.pathname !== targetPath) {
        window.history.pushState({ tab: newTab }, '', targetPath);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (mobileMenuRef.current && !mobileMenuRef.current.contains(e.target as Node)) {
        setMobileMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    const handleUrlChange = () => {
      setActiveTab(parseInitialTab());
    };
    window.addEventListener('popstate', handleUrlChange);
    window.addEventListener('hashchange', handleUrlChange);
    return () => {
      window.removeEventListener('popstate', handleUrlChange);
      window.removeEventListener('hashchange', handleUrlChange);
    };
  }, []);

  useEffect(() => {
    const handleStorageUpdate = () => {
      setMeta(getElectionMeta());
      setSeats(getSeats());
      setCandidates(getCandidates());
      setVoters(getPostalVoters());
      setInPersonVotes(getInPersonVotes());
      setEvmPendingTallies(getEvmPendingTallies());
      setPaperTallies(getPaperTallies());
      setLiveTallies(getLiveTallies());
      setPublishedTallies(getPublishedTallies());
      setCandidateIndexMap(getCandidateIndexMap());
      setBoothSessionState(getBoothSession());
    };

    window.addEventListener('storage_updated', handleStorageUpdate);
    window.addEventListener('storage', handleStorageUpdate);
    return () => {
      window.removeEventListener('storage_updated', handleStorageUpdate);
      window.removeEventListener('storage', handleStorageUpdate);
    };
  }, []);

  return (
    <div className="min-h-screen bg-[#0B0F17] text-white flex flex-col relative overflow-x-clip selection:bg-[#C8372D] selection:text-white">
      {/* Starry Sparkling Particle Background */}
      <StarryBackground />

      {/* Persistent Translucent Glassmorphic Navbar */}
      <header className="sticky top-0 z-50 w-full backdrop-blur-xl bg-[#0B0F17]/60 supports-[backdrop-filter]:bg-[#0B0F17]/45 border-b border-white/15 shadow-[0_8px_32px_rgba(0,0,0,0.45)] transition-colors duration-200">
        {/* 5-Color Accent Bar */}
        <div className="h-[3px] w-full flex">
          <div className="bg-[#C8372D] flex-1" title="Club Crimson" />
          <div className="bg-[#3B8E55] flex-1" title="Club Emerald" />
          <div className="bg-[#F2C14E] flex-1" title="Amber Gold" />
          <div className="bg-[#E87A3E] flex-1" title="Warm Tangerine" />
          <div className="bg-[#94A3B8] flex-1" title="Cool Pewter" />
        </div>

        <div className="max-w-7xl mx-auto px-3 py-2 sm:px-6 sm:py-2.5 flex items-center justify-between gap-2 md:grid md:grid-cols-[1fr_auto_1fr] md:gap-4">
          
          {/* Left: Logo & Title */}
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-white/10 border border-white/20 flex items-center justify-center p-0.5 sm:p-1 overflow-hidden shadow-inner shrink-0">
              <img 
                src="/assets/aistudio/KYC_logo_5f1c0457.jpg"
                onError={(e) => {
                  const img = e.currentTarget;
                  if (!img.dataset.fallback) {
                    img.dataset.fallback = '1';
                    img.src = '/public/assets/aistudio/KYC_logo_5f1c0457.jpg';
                  }
                }}
                alt="Kalaigobindopur Youth Club Logo" 
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover rounded-md sm:rounded-lg"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[9px] sm:text-[10px] font-bold tracking-widest text-[#F2C14E] uppercase truncate">
                <span className="truncate">Kalaigobindopur Youth Club</span>
                <span aria-hidden="true" className="text-white/40 hidden sm:inline">·</span>
                <span className="text-slate-300 font-semibold shrink-0 hidden sm:inline">Est. 2020</span>
              </div>
              <h1 className="text-sm sm:text-base font-bold font-editorial text-white tracking-tight truncate leading-tight">
                Executive Election System
              </h1>
            </div>
          </div>

          {/* Center: Desktop / Laptop Navigation Tabs */}
          <nav className="hidden md:flex md:items-center gap-0.5 lg:gap-1 bg-white/[0.06] backdrop-blur-md p-1 rounded-xl border border-white/10 shrink-0">
            <button
              onClick={() => handleTabChange('results')}
              className={`px-2.5 lg:px-3 py-1.5 text-xs font-semibold rounded-lg transition-all duration-150 whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 min-h-[36px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2C14E]/60 cursor-pointer ${
                activeTab === 'results' 
                  ? 'bg-white/20 text-white shadow-sm border border-white/25' 
                  : 'text-slate-300 hover:text-white hover:bg-white/10 border border-transparent'
              }`}
            >
              <Award className="w-3.5 h-3.5 text-[#F2C14E] shrink-0" />
              <span>Live Results</span>
            </button>
            <button
              onClick={() => handleTabChange('candidates')}
              className={`px-2.5 lg:px-3 py-1.5 text-xs font-semibold rounded-lg transition-all duration-150 whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 min-h-[36px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2C14E]/60 cursor-pointer ${
                activeTab === 'candidates' 
                  ? 'bg-white/20 text-white shadow-sm border border-white/25' 
                  : 'text-slate-300 hover:text-white hover:bg-white/10 border border-transparent'
              }`}
            >
              <Users className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>Candidates</span>
            </button>
            <button
              onClick={() => handleTabChange('allresults')}
              className={`px-2.5 lg:px-3 py-1.5 text-xs font-semibold rounded-lg transition-all duration-150 whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 min-h-[36px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2C14E]/60 cursor-pointer ${
                activeTab === 'allresults' 
                  ? 'bg-white/20 text-white shadow-sm border border-white/25' 
                  : 'text-slate-300 hover:text-white hover:bg-white/10 border border-transparent'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5 text-[#F2C14E] shrink-0" />
              <span>All Results</span>
            </button>
            <button
              onClick={() => handleTabChange('postal')}
              className={`px-2.5 lg:px-3 py-1.5 text-xs font-semibold rounded-lg transition-all duration-150 whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 min-h-[36px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E87A3E]/60 cursor-pointer ${
                activeTab === 'postal' 
                  ? 'bg-white/20 text-white shadow-sm border border-white/25' 
                  : 'text-slate-300 hover:text-white hover:bg-white/10 border border-transparent'
              }`}
            >
              <Globe className="w-3.5 h-3.5 text-[#E87A3E] shrink-0" />
              <span>Postal Portal</span>
            </button>
            <button
              onClick={() => handleTabChange('admin')}
              className={`px-2.5 lg:px-3 py-1.5 text-xs font-semibold rounded-lg transition-all duration-150 whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 min-h-[36px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B8E55]/60 cursor-pointer ${
                activeTab === 'admin' 
                  ? 'bg-white/20 text-white shadow-sm border border-white/25' 
                  : 'text-slate-300 hover:text-white hover:bg-white/10 border border-transparent'
              }`}
            >
              <Shield className="w-3.5 h-3.5 text-[#3B8E55] shrink-0" />
              <span>Admin</span>
            </button>
          </nav>

          {/* Right (Desktop): Compact Next Tally Reveal Widget */}
          <div className="hidden md:flex md:justify-end">
            <CompactTallyBadge pendingEvmCount={meta.evm_pending_count} variant="desktop" />
          </div>

          {/* Right (Mobile): Compact Reveal Badge + Three-Dot Dropdown Menu */}
          <div ref={mobileMenuRef} className="flex md:hidden items-center gap-1.5 shrink-0 relative">
            <CompactTallyBadge pendingEvmCount={meta.evm_pending_count} variant="mobile" />
            <button
              type="button"
              onClick={() => setMobileMenuOpen(prev => !prev)}
              aria-label="Open navigation menu"
              aria-expanded={mobileMenuOpen}
              className="w-9 h-9 rounded-xl backdrop-blur-md bg-white/[0.06] hover:bg-white/15 border border-white/15 flex items-center justify-center text-white transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2C14E]/60"
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            {mobileMenuOpen && (
              <div className="absolute right-0 top-[calc(100%+8px)] w-56 backdrop-blur-xl bg-[#0F141E]/95 rounded-2xl border border-white/20 p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.85)] z-50 space-y-1">
                <button
                  type="button"
                  onClick={() => handleTabChange('results')}
                  className={`w-full px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2.5 transition-all cursor-pointer ${
                    activeTab === 'results'
                      ? 'bg-white/15 text-white border border-white/20'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white border border-transparent'
                  }`}
                >
                  <Award className="w-4 h-4 text-[#F2C14E] shrink-0" />
                  <span>Live Results</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleTabChange('candidates')}
                  className={`w-full px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2.5 transition-all cursor-pointer ${
                    activeTab === 'candidates'
                      ? 'bg-white/15 text-white border border-white/20'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white border border-transparent'
                  }`}
                >
                  <Users className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>Candidates</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleTabChange('allresults')}
                  className={`w-full px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2.5 transition-all cursor-pointer ${
                    activeTab === 'allresults'
                      ? 'bg-white/15 text-white border border-white/20'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white border border-transparent'
                  }`}
                >
                  <LayoutGrid className="w-4 h-4 text-[#F2C14E] shrink-0" />
                  <span>All Results</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleTabChange('postal')}
                  className={`w-full px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2.5 transition-all cursor-pointer ${
                    activeTab === 'postal'
                      ? 'bg-white/15 text-white border border-white/20'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white border border-transparent'
                  }`}
                >
                  <Globe className="w-4 h-4 text-[#E87A3E] shrink-0" />
                  <span>Abroad Postal Portal</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleTabChange('admin')}
                  className={`w-full px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2.5 transition-all cursor-pointer ${
                    activeTab === 'admin'
                      ? 'bg-white/15 text-white border border-white/20'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white border border-transparent'
                  }`}
                >
                  <Shield className="w-4 h-4 text-[#3B8E55] shrink-0" />
                  <span>Admin Console</span>
                </button>
              </div>
            )}
          </div>

        </div>
      </header>

      {/* Main Content Viewport */}
      <main
        className={`flex-1 max-w-7xl w-full mx-auto px-4 pt-2 sm:px-6 sm:pt-4 md:px-8 md:pt-4 relative z-10 ${
          activeTab === 'results' ? 'pb-16 sm:pb-14' : 'pb-2 sm:pb-4 md:pb-4'
        }`}
      >
        {activeTab === 'results' && (
          <PublicResultsView
            meta={meta}
            seats={seats}
            candidates={candidates}
            publishedTallies={publishedTallies}
            liveTallies={liveTallies}
            paperTallies={paperTallies}
            voters={voters}
            inPersonVotes={inPersonVotes}
            candidateIndexMap={candidateIndexMap}
            onOpenAllResults={() => handleTabChange('allresults')}
          />
        )}
        {activeTab === 'candidates' && (
          <CandidatesDirectoryView
            seats={seats}
            candidates={candidates}
          />
        )}
        {activeTab === 'allresults' && (
          <AllResultsView
            meta={meta}
            seats={seats}
            candidates={candidates}
            publishedTallies={publishedTallies}
            paperTallies={paperTallies}
            voters={voters}
            inPersonVotes={inPersonVotes}
            candidateIndexMap={candidateIndexMap}
            onBackToResults={() => handleTabChange('results')}
          />
        )}
        {activeTab === 'postal' && (
          <PostalPortalView
            meta={meta}
            seats={seats}
            candidates={candidates}
            onWatchLiveResults={() => handleTabChange('allresults')}
          />
        )}
        {activeTab === 'admin' && (
          <AdminConsoleView
            meta={meta}
            seats={seats}
            candidates={candidates}
            voters={voters}
            inPersonVotes={inPersonVotes}
            evmPendingTallies={evmPendingTallies}
            paperTallies={paperTallies}
            candidateIndexMap={candidateIndexMap}
            boothSession={boothSession}
            liveTallies={liveTallies}
            publishedTallies={publishedTallies}
          />
        )}
      </main>

      {/* Slim Footer (pinned persistently to bottom on Live Results) */}
      <footer
        className={`border-t border-white/10 px-3 sm:px-6 text-center text-[10px] sm:text-xs leading-tight text-slate-400 ${
          activeTab === 'results'
            ? 'fixed bottom-0 inset-x-0 z-40 backdrop-blur-xl bg-[#0B0F17]/80 supports-[backdrop-filter]:bg-[#0B0F17]/65 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] sm:pt-2.5 sm:pb-[max(0.625rem,env(safe-area-inset-bottom))]'
            : 'relative z-20 backdrop-blur-md bg-white/5 py-1.5 sm:py-2.5'
        }`}
      >
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-center sm:justify-between gap-0.5 sm:gap-4">
          <div className="min-w-0">
            <p className="font-semibold text-slate-200 inline-flex items-center gap-1 whitespace-nowrap">
              <svg
                className="w-3 h-3 shrink-0 text-slate-300"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="10" />
                <path d="M14.83 14.83a4 4 0 1 1 0-5.66" />
              </svg>
              <span>KYC Election Commission 2027</span>
            </p>
          </div>

          <p className="text-slate-400 whitespace-nowrap">
            Designed and Developed by{' '}
            <a
              href="https://www.facebook.com/siyam696/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#F2C14E] hover:text-[#F7DC88] underline decoration-[#F2C14E]/45 underline-offset-2 hover:decoration-[#F7DC88] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F2C14E]/60 rounded-sm"
            >
              Siam
            </a>
          </p>
        </div>
      </footer>

      {showConfigModal && (
        <FirebaseConfigModal 
          config={firebaseConfigInput} 
          onClose={() => setShowConfigModal(false)} 
          onSave={(cfg) => {
            saveFirebaseConfig(cfg);
            setFirebaseConfigInput(cfg);
            setShowConfigModal(false);
          }} 
        />
      )}
    </div>
  );
}

// ==========================================
// TAB 1: PUBLIC LIVE RESULTS DASHBOARD
// ==========================================
function PublicResultsView({ meta, seats, candidates, publishedTallies, paperTallies, voters, inPersonVotes, candidateIndexMap, onOpenAllResults }: {
  meta: ElectionMeta;
  seats: Record<string, Seat>;
  candidates: Record<string, Candidate>;
  publishedTallies: Record<string, number>;
  liveTallies: Record<string, number>;
  paperTallies: Record<string, number>;
  voters: Record<string, Voter>;
  inPersonVotes: Record<string, InPersonVote>;
  candidateIndexMap: CandidateIndexEntry[];
  onOpenAllResults: () => void;
}) {
  const postalList = Object.values(voters);
  const postalRegisteredCount = postalList.length;
  const postalCastCount = postalList.filter(v => v.has_voted).length;
  const inPersonRecordCount = Object.keys(inPersonVotes).length;
  const fallbackTotal = postalRegisteredCount + inPersonRecordCount;
  const totalRegistered = meta.total_voters > 0 ? meta.total_voters : fallbackTotal;
  const inPersonRegisteredCount = Math.max(0, totalRegistered - postalRegisteredCount);
  const inPersonCastCount =
    typeof meta.in_person_votes_cast === 'number'
      ? Math.max(0, meta.in_person_votes_cast)
      : inPersonRecordCount;
  const totalCast = postalCastCount + inPersonCastCount;
  const turnoutPct =
    totalRegistered > 0 ? ((Math.min(totalCast, totalRegistered) / totalRegistered) * 100).toFixed(1) : '0';
  const isClosed = meta.status === 'CLOSED';
  const postalVotesByCandidate = computePostalVotesByCandidate(voters, candidateIndexMap);

  const sortedSeats = Object.values(seats).sort((a, b) => a.order - b.order);
  const [resultSeatIndex, setResultSeatIndex] = useState<number>(0);
  const [activeCandidateModal, setActiveCandidateModal] = useState<{ cand: Candidate; votes: number } | null>(null);

  return (
    <div className="space-y-2.5 sm:space-y-4">
      {/* Compact Election Summary Strip (fits cleanly above seat cards on mobile) */}
      <div className="backdrop-blur-md bg-white/[0.04] rounded-2xl border border-white/15 px-2.5 py-2 sm:px-4 sm:py-2.5 grid grid-cols-4 gap-1.5 sm:gap-3 text-center">
        <div className="min-w-0">
          <p className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-wider text-slate-400 truncate">
            Total
          </p>
          <p className="text-sm sm:text-base font-bold font-tabular text-white leading-tight">
            {totalRegistered}
          </p>
          <p className="text-[9px] font-tabular text-slate-400 truncate leading-tight">
            {totalCast} cast
          </p>
        </div>
        <div className="min-w-0 border-l border-white/10 pl-1.5 sm:pl-3">
          <p className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-wider text-teal-300 truncate">
            Postal
          </p>
          <p className="text-sm sm:text-base font-bold font-tabular text-white leading-tight">
            {postalRegisteredCount}
          </p>
          <p className="text-[9px] font-tabular text-teal-300/90 truncate leading-tight">
            {postalCastCount} cast
          </p>
        </div>
        <div className="min-w-0 border-l border-white/10 pl-1.5 sm:pl-3">
          <p className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-wider text-amber-300 truncate">
            In-Person
          </p>
          <p className="text-sm sm:text-base font-bold font-tabular text-white leading-tight">
            {inPersonRegisteredCount}
          </p>
          <p className="text-[9px] font-tabular text-amber-300/90 truncate leading-tight">
            {inPersonCastCount} cast
          </p>
        </div>
        <div className="min-w-0 border-l border-white/10 pl-1.5 sm:pl-3">
          <p className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-wider text-emerald-300 truncate">
            Turnout
          </p>
          <p className="text-sm sm:text-base font-bold font-tabular text-emerald-300 leading-tight">
            {turnoutPct}%
          </p>
          <p className="text-[9px] font-tabular text-slate-400 truncate leading-tight">
            {totalCast}/{totalRegistered}
          </p>
        </div>
      </div>

      {/* Centered Seat Filmstrip Carousel */}
      <div className="space-y-2.5 sm:space-y-3.5">
        {sortedSeats.length === 0 ? (
          <div className="backdrop-blur-md bg-white/[0.04] rounded-3xl border border-white/15 p-8 text-center text-sm text-slate-300">
            No seats configured.
          </div>
        ) : (
          <SeatFilmstrip
            items={sortedSeats}
            activeIndex={resultSeatIndex}
            onChangeIndex={setResultSeatIndex}
            keyExtractor={(seat) => seat.id}
            variant="results"
            ariaLabel="Executive seat results carousel"
            getLabel={(seat) => seat.title}
            renderItem={(seat) => (
              <SeatBarChartCard
                seat={seat}
                candidates={candidates}
                publishedTallies={publishedTallies}
                postalVotesByCandidate={postalVotesByCandidate}
                paperTallies={paperTallies}
                totalRegisteredVoters={totalRegistered}
                onSelectCandidate={(cand, votes) => setActiveCandidateModal({ cand, votes })}
                floating
                isClosed={isClosed}
              />
            )}
          />
        )}

        {/* Navigate to Dedicated All-Results 3x3 Page */}
        <div className="flex justify-center pt-0.5">
          <button
            type="button"
            onClick={onOpenAllResults}
            className="px-5 py-2.5 sm:px-6 sm:py-3 rounded-xl sm:rounded-2xl bg-gradient-to-r from-[#C8372D] via-rose-500 to-[#E87A3E] text-white text-xs sm:text-sm font-semibold shadow-[0_10px_28px_rgba(200,55,45,0.35)] hover:brightness-110 transition-all flex items-center gap-2 cursor-pointer border border-white/20"
          >
            <LayoutGrid className="w-4 h-4" />
            <span>View All Results</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Candidate Voting Card Modal (matching attached mockup image) */}
      {activeCandidateModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="backdrop-blur-xl bg-[#141821]/95 rounded-3xl border border-white/20 max-w-sm w-full p-6 sm:p-8 shadow-[0_25px_60px_rgba(0,0,0,0.8)] relative text-white space-y-6">
            <button
              onClick={() => setActiveCandidateModal(null)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 flex items-center justify-center text-slate-300 hover:text-white transition-all cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div>
              <span className="inline-block px-3 py-1 rounded-xl bg-black/60 backdrop-blur-md border border-white/20 text-xs font-tabular font-bold text-[#F2C14E] shadow-md">
                Ballot #{activeCandidateModal.cand.button_no}
              </span>
            </div>

            <div className="flex justify-center pt-2">
              <CandidateAvatar url={activeCandidateModal.cand.profile_image_url} name={activeCandidateModal.cand.name} size="lg" />
            </div>

            <div className="text-center space-y-2">
              <h3 className="text-xl sm:text-2xl font-bold font-editorial text-white tracking-tight">
                {activeCandidateModal.cand.name}
              </h3>
              {activeCandidateModal.cand.manifesto && (
                <p className="text-xs text-slate-300 leading-relaxed max-w-xs mx-auto">
                  {activeCandidateModal.cand.manifesto}
                </p>
              )}
              <div className="pt-2">
                <span className="inline-block px-3 py-1 rounded-xl bg-[#C8372D]/20 border border-[#C8372D]/40 text-xs font-tabular font-bold text-rose-300">
                  {activeCandidateModal.votes} Total Votes Recorded
                </span>
              </div>
            </div>

            <button
              onClick={() => setActiveCandidateModal(null)}
              className="w-full py-3 bg-white text-black text-xs font-semibold rounded-xl hover:bg-slate-200 transition-colors shadow-lg cursor-pointer"
            >
              Close Card
            </button>
          </div>
        </div>
      )}

    </div>
  );
}

// ==========================================
// DEDICATED ROUTE: ALL LIVE RESULTS (3x3 GRID)
// ==========================================
function AllResultsView({ meta, seats, candidates, publishedTallies, paperTallies, voters, inPersonVotes, candidateIndexMap, onBackToResults }: {
  meta: ElectionMeta;
  seats: Record<string, Seat>;
  candidates: Record<string, Candidate>;
  publishedTallies: Record<string, number>;
  paperTallies: Record<string, number>;
  voters: Record<string, Voter>;
  inPersonVotes: Record<string, InPersonVote>;
  candidateIndexMap: CandidateIndexEntry[];
  onBackToResults: () => void;
}) {
  const votersList = Object.values(voters);
  const inPersonRecordCount = Object.keys(inPersonVotes).length;
  const fallbackTotal = votersList.length + inPersonRecordCount;
  const totalRegistered = meta.total_voters > 0 ? meta.total_voters : fallbackTotal;
  const inPersonCastCount =
    typeof meta.in_person_votes_cast === 'number'
      ? Math.max(0, meta.in_person_votes_cast)
      : inPersonRecordCount;
  const postalVotedCount = votersList.filter(v => v.has_voted).length;
  const totalVoted = postalVotedCount + inPersonCastCount;
  const turnoutPct = totalRegistered > 0 ? ((Math.min(totalVoted, totalRegistered) / totalRegistered) * 100).toFixed(1) : '0';
  const isClosed = meta.status === 'CLOSED';
  const postalVotesByCandidate = computePostalVotesByCandidate(voters, candidateIndexMap);
  const sortedSeats = Object.values(seats).sort((a, b) => a.order - b.order);
  const [activeCandidateModal, setActiveCandidateModal] = useState<{ cand: Candidate; votes: number } | null>(null);
  const [sheetDownloadState, setSheetDownloadState] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');

  const handleDownloadFullSheet = async () => {
    if (sheetDownloadState === 'loading' || sortedSeats.length === 0) return;
    setSheetDownloadState('loading');
    try {
      const blob = await generateAllResultsBoardPngBlob({
        seats: sortedSeats,
        candidates,
        publishedTallies,
        postalVotesByCandidate,
        paperTallies,
        totalRegisteredVoters: totalRegistered,
        totalPostalVoters: postalVotedCount,
        totalInPersonVoters: inPersonCastCount,
        turnoutPct,
        title: 'ফলাফল বিবরণী',
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'kyc-election-results-full.png';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      window.setTimeout(() => URL.revokeObjectURL(url), 2000);
      setSheetDownloadState('done');
      window.setTimeout(() => setSheetDownloadState('idle'), 2800);
    } catch {
      setSheetDownloadState('error');
      window.setTimeout(() => setSheetDownloadState('idle'), 3000);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Summary Strip */}
      <div className="backdrop-blur-md bg-white/[0.04] rounded-2xl border border-white/20 p-5 sm:p-6 shadow-[0_8px_32px_0_rgba(0,0,0,0.36)] flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold border ${
              meta.status === 'OPEN' ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' : 'bg-rose-500/20 text-rose-300 border-rose-500/30'
            }`}>
              <span className={`w-2 h-2 rounded-full mr-2 ${meta.status === 'OPEN' ? 'bg-emerald-400' : 'bg-rose-400 animate-pulse'}`} />
              ELECTION {meta.status}
            </span>
            <span className="text-xs font-tabular text-slate-400">
              {sortedSeats.length} Seats · Linear scale ({totalRegistered} voters)
            </span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold font-editorial text-white tracking-tight">
            All Live Seat Results
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto justify-between lg:justify-end">
          <div className="flex items-center gap-4 bg-black/25 backdrop-blur-md px-4 py-3 rounded-xl border border-white/10">
            <div>
              <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Ballots</p>
              <p className="text-xl font-bold font-tabular text-white">{meta.total_ballots_cast}</p>
            </div>
            <div className="h-7 w-px bg-white/10" />
            <div>
              <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Turnout</p>
              <p className="text-xl font-bold font-tabular text-emerald-400">{turnoutPct}%</p>
            </div>
            <div className="h-7 w-px bg-white/10" />
            <div>
              <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Voted</p>
              <p className="text-xl font-bold font-tabular text-white">{totalVoted}/{totalRegistered}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDownloadFullSheet}
            disabled={sheetDownloadState === 'loading' || sortedSeats.length === 0}
            className="px-4 py-3 rounded-xl bg-gradient-to-r from-[#C9531A] via-[#F28C33] to-[#E3A018] hover:brightness-110 disabled:opacity-60 text-xs font-bold text-[#0B0F17] transition-all flex items-center gap-2 cursor-pointer shadow-lg shadow-[#C9531A]/20"
            title="Download all seat results as a high-resolution PNG sheet"
          >
            {sheetDownloadState === 'loading' ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Rendering HD Sheet…</span>
              </>
            ) : sheetDownloadState === 'done' ? (
              <>
                <Check className="w-4 h-4" />
                <span>Saved HD PNG</span>
              </>
            ) : sheetDownloadState === 'error' ? (
              <>
                <AlertCircle className="w-4 h-4" />
                <span>Retry Download</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>Download Full Sheet</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onBackToResults}
            className="px-4 py-3 rounded-xl border border-white/20 bg-white/[0.06] hover:bg-white/15 text-xs font-semibold text-white transition-all flex items-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Live Results</span>
          </button>
        </div>
      </div>

      {/* 3x3 Seat Results Grid (Reusing SeatBarChartCard) */}
      {sortedSeats.length === 0 ? (
        <div className="backdrop-blur-md bg-white/[0.04] rounded-3xl border border-white/20 p-10 text-center text-sm text-slate-300 shadow-[0_8px_32px_0_rgba(0,0,0,0.36)]">
          No seats configured.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
          {sortedSeats.map((seat) => (
            <SeatBarChartCard
              key={seat.id}
              seat={seat}
              candidates={candidates}
              publishedTallies={publishedTallies}
              postalVotesByCandidate={postalVotesByCandidate}
              paperTallies={paperTallies}
              totalRegisteredVoters={totalRegistered}
              onSelectCandidate={(cand, votes) => setActiveCandidateModal({ cand, votes })}
              compact
              isClosed={isClosed}
            />
          ))}
        </div>
      )}

      {/* Candidate Detail Modal */}
      {activeCandidateModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="backdrop-blur-xl bg-[#141821]/95 rounded-3xl border border-white/20 max-w-sm w-full p-6 sm:p-8 shadow-[0_25px_60px_rgba(0,0,0,0.8)] relative text-white space-y-6">
            <button
              onClick={() => setActiveCandidateModal(null)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 flex items-center justify-center text-slate-300 hover:text-white transition-all cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div>
              <span className="inline-block px-3 py-1 rounded-xl bg-black/60 backdrop-blur-md border border-white/20 text-xs font-tabular font-bold text-[#F2C14E] shadow-md">
                Ballot #{activeCandidateModal.cand.button_no}
              </span>
            </div>

            <div className="flex justify-center pt-2">
              <CandidateAvatar url={activeCandidateModal.cand.profile_image_url} name={activeCandidateModal.cand.name} size="lg" />
            </div>

            <div className="text-center space-y-2">
              <h3 className="text-xl sm:text-2xl font-bold font-editorial text-white tracking-tight">
                {activeCandidateModal.cand.name}
              </h3>
              {activeCandidateModal.cand.manifesto && (
                <p className="text-xs text-slate-300 leading-relaxed max-w-xs mx-auto">
                  {activeCandidateModal.cand.manifesto}
                </p>
              )}
              <div className="pt-2">
                <span className="inline-block px-3 py-1 rounded-xl bg-[#C8372D]/20 border border-[#C8372D]/40 text-xs font-tabular font-bold text-rose-300">
                  {activeCandidateModal.votes} Total Votes Recorded
                </span>
              </div>
            </div>

            <button
              onClick={() => setActiveCandidateModal(null)}
              className="w-full py-3 bg-white text-black text-xs font-semibold rounded-xl hover:bg-slate-200 transition-colors shadow-lg cursor-pointer"
            >
              Close Card
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ==========================================
// TAB 2: ABROAD POSTAL BALLOT PORTAL
// ==========================================
function PostalPortalView({ meta, seats, candidates, onWatchLiveResults }: {
  meta: ElectionMeta;
  seats: Record<string, Seat>;
  candidates: Record<string, Candidate>;
  onWatchLiveResults: () => void;
}) {
  const [step, setStep] = useState<'login' | 'ballot' | 'review' | 'receipt'>('login');
  const [voterIdInput, setVoterIdInput] = useState<string>('');
  const [pinInput, setPinInput] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [currentVoter, setCurrentVoter] = useState<Voter | null>(null);
  const [selections, setSelections] = useState<Record<string, string>>({});
  const [postalSeatIndex, setPostalSeatIndex] = useState<number>(0);
  const [confirmationHash, setConfirmationHash] = useState<string>('');
  const [returningPhotocardVoter, setReturningPhotocardVoter] = useState<Voter | null>(null);

  const sortedSeats = Object.values(seats).sort((a, b) => a.order - b.order);

  useEffect(() => {
    if (!returningPhotocardVoter) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setReturningPhotocardVoter(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [returningPhotocardVoter]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const voters = getPostalVoters();
    const voter = voters[voterIdInput.trim()];

    if (!voter) {
      setErrorMsg('Voting ID not found.');
      return;
    }
    if (!voter.is_postal) {
      setErrorMsg('Voter is In-Person EVM. Cannot vote via postal portal.');
      return;
    }
    if (voter.pin !== pinInput.trim()) {
      setErrorMsg('Incorrect Secret PIN.');
      return;
    }

    // Returning voter who already cast their ballot: show their Vote Casted photocard popup
    // (works even if polls are now closed so they can always re-download it later).
    if (voter.has_voted) {
      setReturningPhotocardVoter(voter);
      setPinInput('');
      return;
    }

    if (meta.status !== 'OPEN') {
      setErrorMsg('Election is closed.');
      return;
    }

    setCurrentVoter(voter);
    setPostalSeatIndex(0);
    setStep('ballot');
  };

  const allSeatsSelected = sortedSeats.every(seat => selections[seat.id]);

  const [isSubmittingBallot, setIsSubmittingBallot] = useState(false);

  const handleSubmitBallot = async () => {
    if (!currentVoter || isSubmittingBallot) return;
    setErrorMsg('');
    setIsSubmittingBallot(true);
    try {
      const res = await castPostalBallot(currentVoter.id, selections);
      if (!res.success) {
        setErrorMsg(res.error || 'Failed.');
        return;
      }
      setConfirmationHash(res.confirmationHash || 'KYC-PB-CONFIRMED');
      setStep('receipt');
    } finally {
      setIsSubmittingBallot(false);
    }
  };

  return (
    <div className={`${step === 'ballot' ? 'max-w-6xl' : 'max-w-3xl'} mx-auto space-y-6`}>
      {step === 'login' && (
        <div className="backdrop-blur-md bg-white/[0.04] rounded-2xl border border-white/20 p-8 shadow-[0_8px_32px_0_rgba(0,0,0,0.36)]">
          <div className="text-center max-w-md mx-auto mb-8">
            <div className="w-12 h-12 bg-amber-500/20 text-amber-300 rounded-xl flex items-center justify-center mx-auto mb-3 border border-amber-500/30">
              <Globe className="w-6 h-6" />
            </div>
            <h2 className="text-2xl font-bold font-editorial text-white">Abroad Postal Ballot Portal</h2>
          </div>

          {errorMsg && (
            <div className="mb-6 p-4 rounded-xl bg-rose-500/20 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4 max-w-md mx-auto">
            <div>
              <label className="block text-[10px] font-semibold text-slate-400 uppercase mb-1.5">Voting ID</label>
              <input 
                type="text" 
                value={voterIdInput}
                onChange={e => setVoterIdInput(e.target.value)}
                placeholder="KYCEC101"
                required
                className="w-full px-4 py-3 bg-black/40 border border-white/20 rounded-xl text-sm text-white focus:outline-none focus:border-white"
              />
            </div>

            <div>
              <label className="block text-[10px] font-semibold text-slate-400 uppercase mb-1.5">Secret 6-Digit PIN</label>
              <input 
                type="password" 
                maxLength={6}
                value={pinInput}
                onChange={e => setPinInput(e.target.value)}
                placeholder="••••••"
                required
                className="w-full px-4 py-3 bg-black/40 border border-white/20 rounded-xl text-sm text-white focus:outline-none focus:border-white font-tabular tracking-widest"
              />
            </div>

            <button 
              type="submit"
              className="w-full py-3.5 bg-white text-black font-semibold rounded-xl hover:bg-slate-200 transition-colors flex items-center justify-center gap-2 mt-4 shadow-lg text-sm"
            >
              <span>Authenticate & Vote</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {step === 'ballot' && currentVoter && (
        <div className="space-y-6">
          <div className="max-w-3xl mx-auto backdrop-blur-md bg-white/[0.04] rounded-2xl border border-white/15 p-5 sm:p-6 shadow-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <VoterAvatar voter={currentVoter} size="md" />
              <div className="space-y-1 min-w-0">
                <h3 className="text-lg sm:text-xl font-bold font-editorial text-white truncate leading-tight">
                  {currentVoter.name}
                </h3>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-300">
                  <span className="font-tabular text-white font-semibold">ID: {currentVoter.id}</span>
                  <span aria-hidden="true" className="text-white/30">·</span>
                  <span className="inline-flex items-center gap-1.5 text-slate-200">
                    <MapPin className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    <span>{currentVoter.voter_country || 'Country not provided'}</span>
                    <span className="text-sm ml-0.5" title={currentVoter.voter_country || 'Bangladesh'}>
                      {getCountryFlagEmoji(currentVoter.voter_country)}
                    </span>
                  </span>
                  {currentVoter.voter_contact && (
                    <>
                      <span aria-hidden="true" className="text-white/30">·</span>
                      <span className="inline-flex items-center gap-1.5 font-tabular text-slate-200">
                        <Phone className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                        <span>{currentVoter.voter_contact}</span>
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="text-left sm:text-right shrink-0 border-t sm:border-t-0 sm:border-l border-white/10 pt-3 sm:pt-0 sm:pl-4">
              <span className="text-[11px] sm:text-xs font-bold text-[#F2C14E] tracking-wider uppercase block">
                Voter Details
              </span>
            </div>
          </div>

          <SectionSeatBallot
            sortedSeats={sortedSeats}
            candidates={candidates}
            selections={selections}
            onSelect={(seatId, candId) => setSelections(prev => ({ ...prev, [seatId]: candId }))}
            currentSeatIndex={postalSeatIndex}
            onChangeSeatIndex={setPostalSeatIndex}
            onFinish={() => setStep('review')}
            finishLabel="Review Ballot"
          />
        </div>
      )}

      {step === 'review' && currentVoter && (
        <div className="backdrop-blur-md bg-white/[0.04] rounded-2xl border border-white/20 p-8 shadow-[0_8px_32px_0_rgba(0,0,0,0.36)] space-y-6">
          <h3 className="text-xl font-bold font-editorial text-white border-b border-white/10 pb-4">Final Ballot Review</h3>

          <div className="space-y-3">
            {sortedSeats.map(seat => {
              const candId = selections[seat.id];
              const cand = candidates[candId];
              return (
                <div key={seat.id} className="flex items-center justify-between p-3.5 rounded-xl bg-black/30 border border-white/10">
                  <span className="text-xs font-semibold text-slate-400 uppercase">{seat.title}</span>
                  <span className="text-sm font-bold text-white">{cand?.name} (#{cand?.button_no})</span>
                </div>
              );
            })}
          </div>

          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-rose-500/20 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-4 border-t border-white/10">
            <button
              onClick={() => setStep('ballot')}
              disabled={isSubmittingBallot}
              className="px-5 py-2.5 border border-white/20 text-xs font-semibold text-white rounded-xl hover:bg-white/10 disabled:opacity-50"
            >
              Back
            </button>
            <button
              onClick={handleSubmitBallot}
              disabled={isSubmittingBallot}
              className="px-6 py-2.5 bg-[#C8372D] text-white text-xs font-semibold rounded-xl hover:bg-[#b02f26] disabled:opacity-60 shadow-lg flex items-center gap-2"
            >
              {isSubmittingBallot ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              {isSubmittingBallot ? 'Submitting...' : 'Confirm & Cast'}
            </button>
          </div>
        </div>
      )}

      {step === 'receipt' && currentVoter && (
        <div className="backdrop-blur-md bg-white/[0.04] rounded-3xl border border-white/20 p-5 sm:p-8 shadow-[0_8px_32px_0_rgba(0,0,0,0.36)] max-w-xl mx-auto space-y-5">
          <div className="text-center space-y-1">
            <h3 className="text-2xl font-bold font-editorial text-white">Ballot Successfully Cast</h3>
            <p className="text-xs text-slate-300">Download your official square photocard to share on social media.</p>
          </div>

          <VoteCastedPhotocard
            voter={currentVoter}
            countryFlag={getCountryFlagEmoji(currentVoter.voter_country)}
            onWatchLiveResults={() => {
              setStep('login');
              setCurrentVoter(null);
              setSelections({});
              onWatchLiveResults();
            }}
          />

          {confirmationHash && (
            <p className="text-center text-[11px] text-slate-400 font-tabular">
              Receipt Ref: <span className="text-slate-200 font-semibold">{confirmationHash}</span>
            </p>
          )}
        </div>
      )}

      {/* Returning Voter Re-Download Photocard Popup Modal */}
      {returningPhotocardVoter && (
        <div
          className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setReturningPhotocardVoter(null);
            }
          }}
        >
          <div className="backdrop-blur-xl bg-[#0F141E]/95 rounded-3xl border border-white/20 max-w-lg w-full p-5 sm:p-7 shadow-[0_25px_70px_rgba(0,0,0,0.85)] relative my-auto space-y-4">
            <button
              type="button"
              onClick={() => setReturningPhotocardVoter(null)}
              aria-label="Close photocard popup"
              className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 flex items-center justify-center text-slate-300 hover:text-white transition-all cursor-pointer z-20"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="text-center pr-8 pl-8 space-y-1">
              <h3 className="text-xl sm:text-2xl font-bold font-editorial text-white">
                Your Vote Casted Card
              </h3>
              <p className="text-xs text-slate-300">
                Your ballot is already recorded. Download your card or watch live results below.
              </p>
            </div>

            <VoteCastedPhotocard
              voter={returningPhotocardVoter}
              countryFlag={getCountryFlagEmoji(returningPhotocardVoter.voter_country)}
              onWatchLiveResults={() => {
                setReturningPhotocardVoter(null);
                onWatchLiveResults();
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

// ==========================================
// TAB 3: PRESIDING OFFICER ADMIN CONSOLE (WITH FULL CRUD & AUTO-GENERATOR)
// ==========================================
function AdminConsoleView({ meta, seats, candidates, voters, inPersonVotes, evmPendingTallies, paperTallies, candidateIndexMap, boothSession, liveTallies, publishedTallies }: {
  meta: ElectionMeta;
  seats: Record<string, Seat>;
  candidates: Record<string, Candidate>;
  voters: Record<string, Voter>;
  inPersonVotes: Record<string, InPersonVote>;
  evmPendingTallies: Record<string, number>;
  paperTallies: Record<string, number>;
  candidateIndexMap: CandidateIndexEntry[];
  boothSession: BoothSession;
  liveTallies: Record<string, number>;
  publishedTallies: Record<string, number>;
}) {
  const [isAdminAuth, setIsAdminAuth] = useState<boolean>(false);
  const [adminPinInput, setAdminPinInput] = useState<string>('');
  const [adminError, setAdminError] = useState<string>('');
  const [adminSuccessMsg, setAdminSuccessMsg] = useState<string>('');
  const [authMode, setAuthMode] = useState<'login' | 'forgot_verify' | 'forgot_reset'>('login');
  const [securityAnswerInput, setSecurityAnswerInput] = useState<string>('');
  const [newPinInput, setNewPinInput] = useState<string>('');
  const [confirmNewPinInput, setConfirmNewPinInput] = useState<string>('');
  const [settingsPin, setSettingsPin] = useState<string>(meta.pin || '');
  const [settingsSQuestion, setSettingsSQuestion] = useState<string>(meta.s_question || '');
  const [settingsTotalVoters, setSettingsTotalVoters] = useState<string>(String(meta.total_voters ?? 0));
  const [settingsInPersonCast, setSettingsInPersonCast] = useState<string>(
    String(meta.in_person_votes_cast ?? Object.keys(inPersonVotes).length)
  );
  const [adminTab, setAdminTab] = useState<'paper' | 'evm' | 'registry' | 'manager' | 'controls'>('paper');

  const [isConnected, setIsConnected] = useState<boolean>(getConnectionStatus());
  const [syncing, setSyncing] = useState<boolean>(false);
  const [syncResult, setSyncResult] = useState<{ success: boolean; error?: string; details?: string } | null>(null);
  const [toastMsg, setToastMsg] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    tone?: 'danger' | 'warning';
    onConfirm: () => Promise<void> | void;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState<boolean>(false);
  const [downloadingCardVoterId, setDownloadingCardVoterId] = useState<string | null>(null);

  const handleDownloadVoterPhotocard = async (voter: Voter) => {
    setDownloadingCardVoterId(voter.id);
    try {
      const countryLabel = voter.voter_country?.trim() || 'Bangladesh';
      const isoCode = getCountryIsoCode(voter.voter_country);
      const blob = await generatePhotocardPngBlob(voter, countryLabel, isoCode);
      const url = URL.createObjectURL(blob);
      const safeId = (voter.id || 'voter').replace(/[^a-zA-Z0-9_-]/g, '');
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `vote-casted-${safeId}.png`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      setToastMsg({ text: `Downloaded photocard for "${voter.name}".`, tone: 'success' });
    } catch {
      setToastMsg({ text: `Failed to generate photocard for "${voter.name}".`, tone: 'error' });
    } finally {
      setDownloadingCardVoterId(null);
    }
  };

  useEffect(() => {
    const unsubscribe = addConnectionListener((status) => {
      setIsConnected(status);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    setSettingsPin(meta.pin || '');
    setSettingsSQuestion(meta.s_question || '');
  }, [meta.pin, meta.s_question]);

  useEffect(() => {
    setSettingsTotalVoters(String(meta.total_voters ?? 0));
  }, [meta.total_voters]);

  useEffect(() => {
    if (typeof meta.in_person_votes_cast === 'number') {
      setSettingsInPersonCast(String(meta.in_person_votes_cast));
    }
  }, [meta.in_person_votes_cast]);

  useEffect(() => {
    if (!toastMsg) return;
    const timer = window.setTimeout(() => setToastMsg(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toastMsg]);

  useEffect(() => {
    if (!pendingConfirm) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !confirmBusy) {
        setPendingConfirm(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pendingConfirm, confirmBusy]);

  // EVM Simulation State
  const [simulatedSelections, setSimulatedSelections] = useState<Record<string, string>>({});
  const [evmSeatIndex, setEvmSeatIndex] = useState<number>(0);
  const [showSimulateDrawer, setShowSimulateDrawer] = useState<boolean>(false);

  // Postal Voter Form State (Add New & Auto-Generator)
  const [voterId, setVoterId] = useState<string>('');
  const [voterName, setVoterName] = useState<string>('');
  const [voterCountryChoice, setVoterCountryChoice] = useState<string>('');
  const [voterCustomCountry, setVoterCustomCountry] = useState<string>('');
  const [voterContact, setVoterContact] = useState<string>('');
  const [voterPin, setVoterPin] = useState<string>('');
  const [voterPrUrl, setVoterPrUrl] = useState<string>('');

  // Registry Multi-Filter State (Unified Postal + In-Person EVM table)
  const [voterSearch, setVoterSearch] = useState<string>('');
  const [channelFilter, setChannelFilter] = useState<'ALL' | 'POSTAL' | 'IN_PERSON'>('ALL');
  const [countryFilter, setCountryFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'VOTED' | 'PENDING'>('ALL');

  // Dedicated Edit Voter Modal State (Postal voters)
  const [editingModalVoter, setEditingModalVoter] = useState<Voter | null>(null);
  const [modalName, setModalName] = useState<string>('');
  const [modalCountryChoice, setModalCountryChoice] = useState<string>('');
  const [modalCustomCountry, setModalCustomCountry] = useState<string>('');
  const [modalContact, setModalContact] = useState<string>('');
  const [modalPin, setModalPin] = useState<string>('');
  const [modalPrUrl, setModalPrUrl] = useState<string>('');

  const openEditModal = (v: Voter) => {
    const resolved = resolveCountryPresetChoice(v.voter_country);
    setEditingModalVoter(v);
    setModalName(v.name);
    setModalCountryChoice(resolved.choice);
    setModalCustomCountry(resolved.custom);
    setModalContact(v.voter_contact || '');
    setModalPin(v.pin);
    setModalPrUrl(v.pr_url || '');
  };

  // Seat Form State (CRUD)
  const [seatTitle, setSeatTitle] = useState<string>('');
  const [seatOrder, setSeatOrder] = useState<number>(1);
  const [editingSeatId, setEditingSeatId] = useState<string | null>(null);

  // Candidate Form State (CRUD)
  const [candName, setCandName] = useState<string>('');
  const [candSeatId, setCandSeatId] = useState<string>('');
  const [candButtonNo, setCandButtonNo] = useState<number>(1);
  const [candManifesto, setCandManifesto] = useState<string>('');
  const [candProfileUrl, setCandProfileUrl] = useState<string>('');
  const [editingCandId, setEditingCandId] = useState<string | null>(null);

  const handleAdminLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const activePin = (meta.pin || '1234').trim();
    if (adminPinInput.trim() === activePin) {
      setIsAdminAuth(true);
      setAdminError('');
      setAdminSuccessMsg('');
      setAdminPinInput('');
    } else {
      setAdminSuccessMsg('');
      setAdminError('Incorrect Admin PIN. Please try again or use Forgot PIN.');
    }
  };

  const handleVerifySecurityAnswer = (e: React.FormEvent) => {
    e.preventDefault();
    setAdminError('');
    setAdminSuccessMsg('');
    const storedAnswer = (meta.s_question || '').trim();
    if (!storedAnswer) {
      setAdminError('Security answer is not set in database (meta/s_question) yet.');
      return;
    }
    if (securityAnswerInput.trim().toLowerCase() === storedAnswer.toLowerCase()) {
      setSecurityAnswerInput('');
      setAuthMode('forgot_reset');
    } else {
      setAdminError('Incorrect answer to the security question.');
    }
  };

  const handleResetPinFromForgot = (e: React.FormEvent) => {
    e.preventDefault();
    setAdminError('');
    const trimmed = newPinInput.trim();
    if (trimmed.length < 4) {
      setAdminError('New PIN must be at least 4 characters.');
      return;
    }
    if (trimmed !== confirmNewPinInput.trim()) {
      setAdminError('PIN confirmation does not match.');
      return;
    }
    updateAdminSecurity(trimmed);
    setNewPinInput('');
    setConfirmNewPinInput('');
    setAdminPinInput('');
    setAuthMode('login');
    setAdminSuccessMsg('Admin PIN updated in database. Sign in with your new PIN.');
  };

  const sortedSeats = Object.values(seats).sort((a, b) => a.order - b.order);
  const postalVotersList = Object.values(voters);
  const inPersonVotesList = Object.values(inPersonVotes).sort((a, b) => a.voter_number - b.voter_number);

  const totalCombinedVoted = postalVotersList.filter(v => v.has_voted).length + inPersonVotesList.length;
  const effectiveTotalVoters = meta.total_voters > 0 ? meta.total_voters : postalVotersList.length + inPersonVotesList.length;
  const remainingVotersCount = Math.max(0, effectiveTotalVoters - totalCombinedVoted);
  const combinedTurnoutPct = effectiveTotalVoters > 0 ? ((totalCombinedVoted / effectiveTotalVoters) * 100).toFixed(1) : '0.0';

  type UnifiedRegistryEntry =
    | { kind: 'POSTAL'; key: string; voter: Voter }
    | { kind: 'IN_PERSON'; key: string; vote: InPersonVote };

  const unifiedRegistryList: UnifiedRegistryEntry[] = [
    ...postalVotersList.map((voter): UnifiedRegistryEntry => ({
      kind: 'POSTAL',
      key: `postal-${voter.id}`,
      voter,
    })),
    ...inPersonVotesList.map((vote): UnifiedRegistryEntry => ({
      kind: 'IN_PERSON',
      key: `evm-${vote.voter_number}`,
      vote,
    })),
  ];

  // Registry Multi-Facet Filter Calculations
  const distinctCountries = Array.from(
    new Set(
      postalVotersList
        .map(v => v.voter_country?.trim())
        .filter((c): c is string => Boolean(c))
    )
  ).sort((a, b) => a.localeCompare(b));

  const filteredRegistry = unifiedRegistryList.filter(entry => {
    if (channelFilter === 'POSTAL' && entry.kind !== 'POSTAL') return false;
    if (channelFilter === 'IN_PERSON' && entry.kind !== 'IN_PERSON') return false;

    if (countryFilter !== 'ALL') {
      if (
        entry.kind !== 'POSTAL' ||
        (entry.voter.voter_country || '').trim().toLowerCase() !== countryFilter.toLowerCase()
      ) {
        return false;
      }
    }

    const hasVoted = entry.kind === 'IN_PERSON' ? true : entry.voter.has_voted;
    if (statusFilter === 'VOTED' && !hasVoted) return false;
    if (statusFilter === 'PENDING' && hasVoted) return false;

    if (voterSearch.trim()) {
      const q = voterSearch.trim().toLowerCase();
      if (entry.kind === 'POSTAL') {
        const v = entry.voter;
        const matchName = v.name.toLowerCase().includes(q);
        const matchId = v.id.toLowerCase().includes(q);
        const matchContact = (v.voter_contact || '').toLowerCase().includes(q);
        const matchCountry = (v.voter_country || '').toLowerCase().includes(q);
        if (!matchName && !matchId && !matchContact && !matchCountry) return false;
      } else {
        const num = String(entry.vote.voter_number);
        const label = `in-person voter #${num} evm #${num} evm-${num}`;
        const matchVoteStr = (entry.vote.casted_vote || '').toLowerCase().includes(q);
        if (!label.includes(q) && !num.includes(q) && !matchVoteStr) return false;
      }
    }

    return true;
  });

  const hasActiveFilters = voterSearch.trim() !== '' || channelFilter !== 'ALL' || countryFilter !== 'ALL' || statusFilter !== 'ALL';
  const handleClearFilters = () => {
    setVoterSearch('');
    setChannelFilter('ALL');
    setCountryFilter('ALL');
    setStatusFilter('ALL');
  };

  const handleUpdateModalVoter = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingModalVoter) return;
    const trimmedName = modalName.trim();
    const trimmedPin = modalPin.trim();
    if (!trimmedName || !trimmedPin) return;

    const trimmedCountry =
      modalCountryChoice === 'Others'
        ? modalCustomCountry.trim()
        : modalCountryChoice.trim();
    const trimmedContact = modalContact.trim();
    const trimmedPrUrl = modalPrUrl.trim();

    if (!trimmedCountry) {
      setToastMsg({ text: 'Please select or enter the voter country.', tone: 'error' });
      return;
    }

    updateVoterRecord({
      ...editingModalVoter,
      name: trimmedName,
      is_postal: true,
      pin: trimmedPin,
      voter_country: trimmedCountry || undefined,
      voter_contact: trimmedContact || undefined,
      pr_url: trimmedPrUrl || undefined,
    });

    setToastMsg({ text: `Postal voter "${trimmedName}" updated.`, tone: 'success' });
    setEditingModalVoter(null);
  };

  // Auto-generate serial postal voter credentials (KYCEC101+)
  const handleAutoGenerate = () => {
    const creds = generateVoterCredentials();
    setVoterId(creds.id);
    setVoterPin(creds.pin);
  };

  const handleSaveVoter = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedId = voterId.trim();
    const trimmedName = voterName.trim();
    const trimmedPin = voterPin.trim();
    if (!trimmedId || !trimmedName || !trimmedPin) return;

    if (voters[trimmedId]) {
      setToastMsg({ text: 'Postal Voter ID already exists.', tone: 'error' });
      return;
    }

    const trimmedCountry =
      voterCountryChoice === 'Others'
        ? voterCustomCountry.trim()
        : voterCountryChoice.trim();
    if (!trimmedCountry) {
      setToastMsg({ text: 'Please select or enter the voter country.', tone: 'error' });
      return;
    }

    const trimmedContact = voterContact.trim();
    const trimmedPrUrl = voterPrUrl.trim();

    addVoterRecord({
      id: trimmedId,
      name: trimmedName,
      is_postal: true,
      pin: trimmedPin,
      has_voted: false,
      ...(trimmedCountry ? { voter_country: trimmedCountry } : {}),
      ...(trimmedContact ? { voter_contact: trimmedContact } : {}),
      ...(trimmedPrUrl ? { pr_url: trimmedPrUrl } : {}),
    });
    setToastMsg({ text: `Postal voter "${trimmedName}" added to registry.`, tone: 'success' });
    setVoterId('');
    setVoterName('');
    setVoterCountryChoice('');
    setVoterCustomCountry('');
    setVoterContact('');
    setVoterPin('');
    setVoterPrUrl('');
  };

  const handleSaveSeat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!seatTitle) return;
    const id = editingSeatId || 'seat_' + Date.now();
    if (editingSeatId) {
      updateSeat({ id, title: seatTitle, order: seatOrder });
      setEditingSeatId(null);
      setToastMsg({ text: `Seat "${seatTitle}" updated.`, tone: 'success' });
    } else {
      addSeat({ id, title: seatTitle, order: seatOrder });
      setToastMsg({ text: `Seat "${seatTitle}" added.`, tone: 'success' });
    }
    setSeatTitle('');
    setSeatOrder(1);
  };

  const handleSaveCandidate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!candName || !candSeatId) return;
    const id = editingCandId || 'cand_' + Date.now();
    const trimmedUrl = candProfileUrl.trim();
    const payload: Candidate = {
      id,
      name: candName,
      seat_id: candSeatId,
      button_no: candButtonNo,
      manifesto: candManifesto,
      ...(trimmedUrl ? { profile_image_url: trimmedUrl } : {}),
    };
    if (editingCandId) {
      updateCandidate(payload);
      setEditingCandId(null);
      setToastMsg({ text: `Candidate "${candName}" updated.`, tone: 'success' });
    } else {
      addCandidate(payload);
      setToastMsg({ text: `Candidate "${candName}" added.`, tone: 'success' });
    }
    setCandName('');
    setCandManifesto('');
    setCandProfileUrl('');
  };

  if (!isAdminAuth) {
    return (
      <div className="max-w-md mx-auto backdrop-blur-md bg-white/[0.04] rounded-2xl border border-white/20 p-8 shadow-[0_8px_32px_0_rgba(0,0,0,0.36)] text-center space-y-6 my-12">
        <div className="w-14 h-14 bg-emerald-500/20 text-emerald-300 rounded-2xl flex items-center justify-center mx-auto border border-emerald-500/30">
          {authMode === 'login' ? <Lock className="w-7 h-7" /> : <Key className="w-7 h-7" />}
        </div>
        <div className="space-y-1">
          <h2 className="text-xl font-bold font-editorial text-white">
            {authMode === 'login'
              ? 'Presiding Officer Login'
              : authMode === 'forgot_verify'
                ? 'Security Verification'
                : 'Reset Admin PIN'}
          </h2>
          {authMode !== 'login' && (
            <p className="text-xs text-slate-400">
              {authMode === 'forgot_verify'
                ? 'Answer the developer security question to reset your PIN.'
                : 'Choose a new PIN for Presiding Officer Console access.'}
            </p>
          )}
        </div>

        {adminError && (
          <div className="p-3 rounded-xl bg-rose-500/20 text-rose-300 text-xs border border-rose-500/30">
            {adminError}
          </div>
        )}
        {adminSuccessMsg && (
          <div className="p-3 rounded-xl bg-emerald-500/20 text-emerald-300 text-xs border border-emerald-500/30">
            {adminSuccessMsg}
          </div>
        )}

        {authMode === 'login' && (
          <form onSubmit={handleAdminLogin} className="space-y-4">
            <input
              type="password"
              maxLength={12}
              value={adminPinInput}
              onChange={e => setAdminPinInput(e.target.value)}
              placeholder="Enter Admin PIN"
              required
              className="w-full px-4 py-3 bg-black/40 border border-white/20 rounded-xl text-sm text-center font-tabular tracking-widest text-white"
            />
            <button type="submit" className="w-full py-3 bg-white text-black text-xs font-semibold rounded-xl hover:bg-slate-200 shadow-lg active:scale-95 transition-transform duration-150">
              Authenticate
            </button>
            <div className="pt-1">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('forgot_verify');
                  setAdminError('');
                  setAdminSuccessMsg('');
                  setSecurityAnswerInput('');
                }}
                className="text-xs font-medium text-amber-300 hover:text-amber-200 underline underline-offset-4 cursor-pointer"
              >
                Forgot PIN?
              </button>
            </div>
          </form>
        )}

        {authMode === 'forgot_verify' && (
          <form onSubmit={handleVerifySecurityAnswer} className="space-y-4 text-left">
            <div className="p-3.5 rounded-xl bg-black/30 border border-white/10 space-y-1">
              <span className="text-[10px] font-semibold text-amber-300 uppercase tracking-wider">Security Question</span>
              <p className="text-xs font-medium text-white">
                What is the childhood name of this portal developer?
              </p>
            </div>
            <input
              type="text"
              value={securityAnswerInput}
              onChange={e => setSecurityAnswerInput(e.target.value)}
              placeholder="Enter childhood name"
              required
              className="w-full px-4 py-3 bg-black/40 border border-white/20 rounded-xl text-sm text-white"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setAdminError('');
                }}
                className="flex-1 py-3 border border-white/20 text-white text-xs font-semibold rounded-xl hover:bg-white/10 active:scale-95 transition-transform duration-150"
              >
                Back to Login
              </button>
              <button
                type="submit"
                className="flex-1 py-3 bg-white text-black text-xs font-semibold rounded-xl hover:bg-slate-200 shadow-lg active:scale-95 transition-transform duration-150"
              >
                Verify Answer
              </button>
            </div>
          </form>
        )}

        {authMode === 'forgot_reset' && (
          <form onSubmit={handleResetPinFromForgot} className="space-y-4 text-left">
            <div>
              <label className="block text-[10px] font-semibold text-slate-400 uppercase mb-1">New Admin PIN</label>
              <input
                type="password"
                minLength={4}
                maxLength={12}
                value={newPinInput}
                onChange={e => setNewPinInput(e.target.value)}
                placeholder="At least 4 characters"
                required
                className="w-full px-4 py-3 bg-black/40 border border-white/20 rounded-xl text-sm text-center font-tabular tracking-widest text-white"
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-slate-400 uppercase mb-1">Confirm New PIN</label>
              <input
                type="password"
                minLength={4}
                maxLength={12}
                value={confirmNewPinInput}
                onChange={e => setConfirmNewPinInput(e.target.value)}
                placeholder="Re-enter new PIN"
                required
                className="w-full px-4 py-3 bg-black/40 border border-white/20 rounded-xl text-sm text-center font-tabular tracking-widest text-white"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setAdminError('');
                  setNewPinInput('');
                  setConfirmNewPinInput('');
                }}
                className="flex-1 py-3 border border-white/20 text-white text-xs font-semibold rounded-xl hover:bg-white/10 active:scale-95 transition-transform duration-150"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-3 bg-emerald-600 text-white text-xs font-semibold rounded-xl hover:bg-emerald-700 shadow-lg active:scale-95 transition-transform duration-150"
              >
                Save New PIN
              </button>
            </div>
          </form>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      
      {/* Admin Header & Sub-Nav */}
      <div className="backdrop-blur-md bg-white/[0.04] rounded-2xl border border-white/20 p-6 shadow-[0_8px_32px_0_rgba(0,0,0,0.36)] flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold font-editorial text-white">Presiding Officer Console</h2>
          <div className="flex items-center gap-2 mt-1">
            <span className={`w-2.5 h-2.5 rounded-full ${isConnected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400 animate-bounce'}`}></span>
            <span className="text-xs font-medium text-slate-300">
              {isConnected ? 'Firebase RTDB: Connected (Live)' : 'Firebase RTDB: Connecting / Offline'}
            </span>
          </div>
        </div>

        <div className="w-full md:w-auto flex items-center gap-1 bg-black/30 backdrop-blur-md p-1 rounded-xl border border-white/10 overflow-x-auto max-w-full">
          <button type="button" onClick={() => setAdminTab('paper')} className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer ${adminTab === 'paper' ? 'bg-white/25 text-white shadow' : 'text-slate-300 hover:text-white'}`}>Paper Tally</button>
          <button type="button" onClick={() => setAdminTab('evm')} className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer ${adminTab === 'evm' ? 'bg-white/25 text-white shadow' : 'text-slate-300 hover:text-white'}`}>EVM Booth</button>
          <button type="button" onClick={() => setAdminTab('registry')} className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer ${adminTab === 'registry' ? 'bg-white/25 text-white shadow' : 'text-slate-300 hover:text-white'}`}>Voter Registry (CRUD)</button>
          <button type="button" onClick={() => setAdminTab('manager')} className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer ${adminTab === 'manager' ? 'bg-white/25 text-white shadow' : 'text-slate-300 hover:text-white'}`}>Seats & Candidates</button>
          <button type="button" onClick={() => setAdminTab('controls')} className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer ${adminTab === 'controls' ? 'bg-white/25 text-white shadow' : 'text-slate-300 hover:text-white'}`}>Election Controls</button>
        </div>
      </div>

      {/* Sub-Tab: Manual Paper Ballot Batch Tally */}
      {adminTab === 'paper' && (
        <PaperTallyPanel
          seats={seats}
          candidates={candidates}
          publishedTallies={publishedTallies}
          paperTallies={paperTallies}
          voters={voters}
          candidateIndexMap={candidateIndexMap}
          meta={meta}
          onNotify={(text, tone) => setToastMsg({ text, tone })}
        />
      )}

      {/* Sub-Tab 1: EVM Test Simulator (Pre-ESP-8266 Verification) */}
      {adminTab === 'evm' && (() => {
        const liveSum = Object.values(liveTallies).reduce((s, n) => s + (Number(n) || 0), 0);
        const publishedSum = Object.values(publishedTallies).reduce((s, n) => s + (Number(n) || 0), 0);
        const pendingEvmVotesTotal = Object.values(evmPendingTallies).reduce((s, n) => s + (Number(n) || 0), 0);
        const nextEvmNum = Math.max(1, meta.next_evm_voter_number || 1);
        const pendingCount = Math.max(0, Math.min(2, meta.evm_pending_count || 0));

        return (
          <div className="space-y-6">
            <div className="backdrop-blur-md bg-white/[0.04] rounded-2xl border border-white/20 p-6 shadow-[0_8px_32px_0_rgba(0,0,0,0.36)] space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-bold text-base font-editorial text-white">EVM Test Simulator</h3>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                      Testing Only · Pre-ESP-8266
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">
                    Writes strictly <span className="font-mono text-slate-200">{`{ voter_number, casted_vote }`}</span> to <span className="font-mono text-slate-200">voters/in-person/&#123;n&#125;</span> to test vote counting and the 3-EVM-vote batch reveal before hardware deployment.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={meta.status !== 'OPEN'}
                  onClick={() => {
                    const res = authorizeNextEvmVoter();
                    if (!res.success) {
                      setToastMsg({ text: res.error || 'Could not start simulation.', tone: 'error' });
                      return;
                    }
                    setSimulatedSelections({});
                    setEvmSeatIndex(0);
                    setShowSimulateDrawer(true);
                  }}
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:bg-white/10 disabled:text-slate-400 text-white text-xs font-semibold rounded-xl shadow-lg cursor-pointer disabled:cursor-not-allowed shrink-0 transition-all"
                >
                  Simulate Next Voter #{nextEvmNum}
                </button>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="p-4 rounded-xl bg-black/25 border border-white/10 space-y-1">
                  <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Next EVM Voter #</p>
                  <p className="text-2xl font-bold font-tabular text-white">#{nextEvmNum}</p>
                </div>
                <div className="p-4 rounded-xl bg-black/25 border border-white/10 space-y-1">
                  <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Pending EVM Batch</p>
                  <p className="text-2xl font-bold font-tabular text-[#F2C14E]">{pendingCount} / 3</p>
                  <p className="text-[10px] text-slate-400">
                    {pendingEvmVotesTotal} seat marks held
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-black/25 border border-white/10 space-y-1">
                  <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Live Tallies Sum</p>
                  <p className="text-2xl font-bold font-tabular text-emerald-300">{liveSum}</p>
                </div>
                <div className="p-4 rounded-xl bg-black/25 border border-white/10 space-y-1">
                  <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Published Tallies Sum</p>
                  <p className="text-2xl font-bold font-tabular text-white">{publishedSum}</p>
                </div>
              </div>

              {boothSession.unlocked && !showSimulateDrawer && (
                <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-between gap-3">
                  <p className="text-xs text-emerald-200">
                    Test session unlocked for <span className="font-tabular font-bold">Voter #{boothSession.active_voter_id || nextEvmNum}</span>.
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowSimulateDrawer(true)}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    Open Ballot
                  </button>
                </div>
              )}
            </div>

            {showSimulateDrawer && (
              <div className="backdrop-blur-md bg-white/[0.04] text-white rounded-3xl p-6 border border-white/20 shadow-[0_8px_32px_0_rgba(0,0,0,0.36)] space-y-6">
                <div className="flex items-center justify-between border-b border-white/10 pb-4">
                  <h4 className="font-bold text-lg flex items-center gap-2">
                    <Terminal className="w-5 h-5 text-amber-400" />
                    Simulated EVM Ballot — Voter #{boothSession.active_voter_id || nextEvmNum}
                  </h4>
                  <button type="button" onClick={() => setShowSimulateDrawer(false)} className="text-slate-400 hover:text-white cursor-pointer">
                    Close
                  </button>
                </div>

                <SectionSeatBallot
                  sortedSeats={sortedSeats}
                  candidates={candidates}
                  selections={simulatedSelections}
                  onSelect={(seatId, candId) => setSimulatedSelections(prev => ({ ...prev, [seatId]: candId }))}
                  currentSeatIndex={evmSeatIndex}
                  onChangeSeatIndex={setEvmSeatIndex}
                  onFinish={() => {
                    const res = castBoothVote(simulatedSelections);
                    setShowSimulateDrawer(false);
                    setEvmSeatIndex(0);
                    setSimulatedSelections({});
                    if (!res.success) {
                      setToastMsg({ text: res.error || 'Failed to cast simulated EVM vote.', tone: 'error' });
                      return;
                    }
                    if (res.revealedBatch) {
                      setToastMsg({
                        text: `EVM Voter #${res.voterNumber} cast — 3-vote EVM batch revealed to public results!`,
                        tone: 'success',
                      });
                    } else {
                      const remaining = Math.max(1, 3 - (pendingCount + 1));
                      setToastMsg({
                        text: `EVM Voter #${res.voterNumber} saved as pending (${remaining} more EVM ${remaining === 1 ? 'vote' : 'votes'} until reveal).`,
                        tone: 'success',
                      });
                    }
                  }}
                  finishLabel={`Cast Test Ballot (#${boothSession.active_voter_id || nextEvmNum})`}
                />
              </div>
            )}
          </div>
        );
      })()}

      {/* Sub-Tab 2: Unified Voter Registry (Postal + In-Person EVM in ONE Table) */}
      {adminTab === 'registry' && (
        <div className="space-y-6">
          <div className="backdrop-blur-md bg-white/[0.04] rounded-2xl border border-white/20 p-6 shadow-[0_8px_32px_0_rgba(0,0,0,0.36)] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <h3 className="font-bold text-base font-editorial text-white">
                  Add Postal Voter Record
                </h3>
                <p className="text-xs text-slate-400">Register abroad postal voters under <span className="font-mono text-slate-300">voters/postal</span>. In-person EVM votes arrive automatically from ESP-8266 into the unified table below.</p>
              </div>
              <button
                type="button"
                onClick={handleAutoGenerate}
                className="px-4 py-2 bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xs font-semibold rounded-xl hover:opacity-90 shadow-lg flex items-center gap-1.5 self-start sm:self-auto shrink-0 active:scale-95 transition-transform"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Auto-Generate ID & PIN</span>
              </button>
            </div>

            <form onSubmit={handleSaveVoter} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-[10px] font-semibold text-slate-400 uppercase mb-1">Voting ID</label>
                <input 
                  type="text"
                  value={voterId}
                  onChange={e => setVoterId(e.target.value)}
                  placeholder="KYCEC101"
                  required
                  className="w-full px-3.5 py-2.5 bg-black/40 border border-white/20 rounded-xl text-xs text-white font-tabular focus:border-amber-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-slate-400 uppercase mb-1">Member Name</label>
                <input 
                  type="text"
                  value={voterName}
                  onChange={e => setVoterName(e.target.value)}
                  placeholder="Full Name"
                  required
                  className="w-full px-3.5 py-2.5 bg-black/40 border border-white/20 rounded-xl text-xs text-white focus:border-amber-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-slate-400 uppercase mb-1">Secret PIN</label>
                <input
                  type="text"
                  value={voterPin}
                  onChange={e => setVoterPin(e.target.value)}
                  placeholder="6-Digit PIN"
                  required
                  className="w-full px-3.5 py-2.5 bg-black/40 border border-white/20 rounded-xl text-xs text-white font-tabular focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-[10px] font-semibold text-slate-400 uppercase mb-1">Voter Country</label>
                <select
                  value={voterCountryChoice}
                  onChange={e => {
                    const nextChoice = e.target.value;
                    setVoterCountryChoice(nextChoice);
                    if (nextChoice !== 'Others') {
                      setVoterCustomCountry('');
                    }
                    if (nextChoice) {
                      setVoterContact(prev => applyDialCodeToContact(prev, nextChoice));
                    }
                  }}
                  required
                  className="w-full px-3.5 py-2.5 bg-black/40 border border-white/20 rounded-xl text-xs text-white focus:border-amber-400 focus:outline-none"
                >
                  <option value="" className="bg-slate-900">Select Country</option>
                  {POSTAL_COUNTRY_PRESETS.map(item => (
                    <option key={item.name} value={item.name} className="bg-slate-900">
                      {item.name} ({item.dialCode})
                    </option>
                  ))}
                  <option value="Others" className="bg-slate-900">Others</option>
                </select>
                {voterCountryChoice === 'Others' && (
                  <input
                    type="text"
                    value={voterCustomCountry}
                    onChange={e => setVoterCustomCountry(e.target.value)}
                    placeholder="Enter country name"
                    required
                    className="w-full px-3.5 py-2.5 bg-black/40 border border-amber-400/40 rounded-xl text-xs text-white focus:border-amber-400 focus:outline-none"
                  />
                )}
              </div>
              <div className="sm:col-span-1 lg:col-span-2">
                <label className="block text-[10px] font-semibold text-slate-400 uppercase mb-1">Voter Contact (WhatsApp with Country Code)</label>
                <input
                  type="tel"
                  value={voterContact}
                  onChange={e => setVoterContact(e.target.value)}
                  placeholder="+966 5X XXX XXXX"
                  required
                  className="w-full px-3.5 py-2.5 bg-black/40 border border-white/20 rounded-xl text-xs text-white font-tabular focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-3">
                <label className="block text-[10px] font-semibold text-slate-400 uppercase mb-1">
                  Profile Photo URL (Google Drive Public Link or Direct Image URL - Optional)
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="url"
                    value={voterPrUrl}
                    onChange={e => setVoterPrUrl(e.target.value)}
                    placeholder="https://drive.google.com/file/d/... or direct image URL"
                    className="w-full px-3.5 py-2.5 bg-black/40 border border-white/20 rounded-xl text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="px-6 py-2.5 bg-white text-black text-xs font-semibold rounded-xl hover:bg-slate-200 shrink-0 shadow-lg active:scale-95 transition-transform"
                  >
                    Add Postal Voter
                  </button>
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  Google Drive links (sharing link / thumbnail) are automatically converted to high-resolution voter profile pictures.
                </p>
              </div>
            </form>
          </div>

          {/* Unified Voters Table (Postal + In-Person EVM) with Multi-Facet Filters */}
          <div className="backdrop-blur-md bg-white/[0.04] rounded-2xl border border-white/20 overflow-hidden shadow-[0_8px_32px_0_rgba(0,0,0,0.36)]">
            {/* Header & Filter Controls Toolbar */}
            <div className="p-4 bg-black/30 border-b border-white/10 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-bold text-sm text-white">Voter Registry (Postal &amp; In-Person EVM)</h3>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-white/10 text-slate-300">
                    {filteredRegistry.length} of {unifiedRegistryList.length}
                  </span>
                  {hasActiveFilters && (
                    <span className="text-[10px] text-amber-300 bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 rounded-full font-semibold">
                      Filtered
                    </span>
                  )}
                </div>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={handleClearFilters}
                    className="self-start sm:self-auto text-xs text-amber-300 hover:text-amber-200 underline underline-offset-4 flex items-center gap-1"
                  >
                    <X className="w-3 h-3" /> Reset Filters
                  </button>
                )}
              </div>

              {/* Multi-facet filter controls grid: Search, Channel, Country, Status */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1">
                {/* 1. Text Search */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={voterSearch}
                    onChange={e => setVoterSearch(e.target.value)}
                    placeholder="Search name, ID, EVM #, contact..."
                    className="w-full pl-9 pr-7 py-2 bg-black/40 border border-white/20 rounded-xl text-xs text-white placeholder-slate-400 focus:border-amber-400 focus:outline-none"
                  />
                  {voterSearch && (
                    <button
                      type="button"
                      onClick={() => setVoterSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                      title="Clear search"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {/* 2. Channel Filter */}
                <div>
                  <select
                    value={channelFilter}
                    onChange={e => setChannelFilter(e.target.value as any)}
                    className="w-full px-3 py-2 bg-black/40 border border-white/20 rounded-xl text-xs text-white focus:border-amber-400 focus:outline-none"
                  >
                    <option value="ALL" className="bg-slate-900">All Channels ({unifiedRegistryList.length})</option>
                    <option value="POSTAL" className="bg-slate-900">
                      Abroad Postal ({postalVotersList.length})
                    </option>
                    <option value="IN_PERSON" className="bg-slate-900">
                      In-Person EVM ({inPersonVotesList.length})
                    </option>
                  </select>
                </div>

                {/* 3. Country Filter */}
                <div>
                  <select
                    value={countryFilter}
                    onChange={e => setCountryFilter(e.target.value)}
                    className="w-full px-3 py-2 bg-black/40 border border-white/20 rounded-xl text-xs text-white focus:border-amber-400 focus:outline-none"
                  >
                    <option value="ALL" className="bg-slate-900">
                      All Countries {distinctCountries.length > 0 ? `(${distinctCountries.length})` : ''}
                    </option>
                    {distinctCountries.map(c => (
                      <option key={c} value={c} className="bg-slate-900">
                        {c} ({postalVotersList.filter(v => (v.voter_country || '').trim().toLowerCase() === c.toLowerCase()).length})
                      </option>
                    ))}
                  </select>
                </div>

                {/* 4. Status Filter */}
                <div>
                  <select
                    value={statusFilter}
                    onChange={e => setStatusFilter(e.target.value as any)}
                    className="w-full px-3 py-2 bg-black/40 border border-white/20 rounded-xl text-xs text-white focus:border-amber-400 focus:outline-none"
                  >
                    <option value="ALL" className="bg-slate-900">All Status ({unifiedRegistryList.length})</option>
                    <option value="VOTED" className="bg-slate-900">
                      Voted ({totalCombinedVoted})
                    </option>
                    <option value="PENDING" className="bg-slate-900">
                      Pending ({postalVotersList.filter(v => !v.has_voted).length})
                    </option>
                  </select>
                </div>
              </div>
            </div>

            {/* Unified Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-black/20 text-slate-400 uppercase font-semibold border-b border-white/15">
                  <tr>
                    <th className="p-3.5">ID / #</th>
                    <th className="p-3.5">Voter</th>
                    <th className="p-3.5">Channel</th>
                    <th className="p-3.5">Country / Vote Data</th>
                    <th className="p-3.5">PIN</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {filteredRegistry.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-slate-400">
                        <Filter className="w-6 h-6 mx-auto mb-2 text-slate-500 opacity-60" />
                        <p className="text-xs font-medium text-slate-300">No voters found matching current filters.</p>
                        {hasActiveFilters && (
                          <button
                            type="button"
                            onClick={handleClearFilters}
                            className="mt-3 px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white text-xs rounded-lg transition-colors inline-flex items-center gap-1.5"
                          >
                            <X className="w-3 h-3" /> Clear All Filters
                          </button>
                        )}
                      </td>
                    </tr>
                  ) : (
                    filteredRegistry.map(entry => {
                      if (entry.kind === 'IN_PERSON') {
                        const rec = entry.vote;
                        return (
                          <tr key={entry.key} className="hover:bg-white/5 transition-colors">
                            <td className="p-3.5 font-tabular font-bold text-emerald-300 whitespace-nowrap">
                              EVM #{rec.voter_number}
                            </td>
                            <td className="p-3.5">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className="w-8 h-8 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 flex items-center justify-center shrink-0 text-[10px] font-tabular font-bold">
                                  #{rec.voter_number}
                                </div>
                                <span className="font-semibold text-white truncate">In-Person Voter #{rec.voter_number}</span>
                              </div>
                            </td>
                            <td className="p-3.5 whitespace-nowrap">
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                                In-Person EVM
                              </span>
                            </td>
                            <td className="p-3.5 text-slate-300">
                              <span className="font-mono text-[10px] text-slate-300 bg-black/35 border border-white/10 px-2 py-1 rounded-md inline-block max-w-[200px] truncate" title={rec.casted_vote}>
                                {rec.casted_vote || '—'}
                              </span>
                            </td>
                            <td className="p-3.5 text-slate-500 whitespace-nowrap">—</td>
                            <td className="p-3.5 whitespace-nowrap">
                              <span className="text-emerald-400 font-semibold inline-flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3" /> Voted
                              </span>
                            </td>
                            <td className="p-3.5 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => {
                                  setPendingConfirm({
                                    title: `Revoke In-Person Vote #${rec.voter_number}?`,
                                    description: `Removes EVM ballot #${rec.voter_number} (${rec.casted_vote || 'tracked ballot'}) from live tallies and its corresponding published or pending EVM batch. The handwritten voter number sequence will NOT shift.`,
                                    confirmLabel: 'Revoke EVM Vote',
                                    tone: 'warning',
                                    onConfirm: () => {
                                      const res = revokeInPersonVote(rec.voter_number);
                                      if (res.success) {
                                        setToastMsg({ text: `In-person EVM vote #${rec.voter_number} revoked.`, tone: 'success' });
                                      } else {
                                        setToastMsg({ text: res.error || 'Failed to revoke EVM vote.', tone: 'error' });
                                      }
                                    },
                                  });
                                }}
                                className="px-2.5 py-1 bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded text-[10px] font-semibold hover:bg-amber-500/30 active:scale-95 transition-transform duration-150 inline-flex items-center gap-1 cursor-pointer"
                                title="Eliminate this in-person EVM ballot by its handwritten voter number"
                              >
                                <RotateCcw className="w-3 h-3" /> Revoke Vote
                              </button>
                            </td>
                          </tr>
                        );
                      }

                      const v = entry.voter;
                      const inviteUrl = buildWhatsAppInviteUrl(v);
                      return (
                        <tr key={entry.key} className="hover:bg-white/5 transition-colors">
                          <td className="p-3.5 font-tabular font-bold text-white whitespace-nowrap">{v.id}</td>
                          <td className="p-3.5">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <VoterAvatar voter={v} size="sm" />
                              <span className="font-semibold text-white truncate">{v.name}</span>
                            </div>
                          </td>
                          <td className="p-3.5 whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                              Abroad Postal
                            </span>
                          </td>
                          <td className="p-3.5 text-slate-300">
                            <div className="space-y-0.5">
                              <p className="text-white font-medium flex items-center gap-1">
                                <MapPin className="w-3 h-3 text-amber-400 shrink-0" />
                                <span>{v.voter_country || '—'}</span>
                                <span className="text-xs ml-0.5" title={v.voter_country || 'Bangladesh'}>
                                  {getCountryFlagEmoji(v.voter_country)}
                                </span>
                              </p>
                              <p className="text-[11px] font-tabular text-slate-400 flex items-center gap-1">
                                <Phone className="w-3 h-3 text-slate-500 shrink-0" />
                                <span>{v.voter_contact || 'No contact'}</span>
                              </p>
                            </div>
                          </td>
                          <td className="p-3.5 font-tabular text-slate-300 whitespace-nowrap">{v.pin}</td>
                          <td className="p-3.5 whitespace-nowrap">
                            {v.has_voted ? (
                              <span className="text-emerald-400 font-semibold inline-flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3" /> Voted
                              </span>
                            ) : (
                              <span className="text-slate-400">Pending</span>
                            )}
                          </td>
                          <td className="p-3.5 text-right whitespace-nowrap space-x-1.5">
                            {inviteUrl ? (
                              <a
                                href={inviteUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded text-[10px] font-semibold hover:bg-emerald-500/30 active:scale-95 transition-transform duration-150"
                                title="Send WhatsApp invite with ID, PIN, and direct postal ballot portal link"
                              >
                                <MessageCircle className="w-3 h-3" /> Invite
                              </a>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setToastMsg({ text: `Add a valid WhatsApp contact number with country code for ${v.name} first.`, tone: 'error' })}
                                className="inline-flex items-center gap-1 px-2.5 py-1 bg-white/10 text-slate-400 rounded text-[10px] hover:bg-white/15 active:scale-95 transition-transform duration-150"
                              >
                                <MessageCircle className="w-3 h-3" /> Invite
                              </button>
                            )}

                            {/* Download Vote Casted Photocard Button */}
                            <button
                              type="button"
                              onClick={() => handleDownloadVoterPhotocard(v)}
                              disabled={downloadingCardVoterId === v.id}
                              className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#F2C14E]/20 text-[#F7DC88] border border-[#F2C14E]/30 rounded text-[10px] font-semibold hover:bg-[#F2C14E]/30 disabled:opacity-60 active:scale-95 transition-transform duration-150 cursor-pointer"
                              title="Download this voter's Vote Casted photocard PNG"
                            >
                              {downloadingCardVoterId === v.id ? (
                                <>
                                  <RefreshCw className="w-3 h-3 animate-spin" /> Saving...
                                </>
                              ) : (
                                <>
                                  <Download className="w-3 h-3" /> Download
                                </>
                              )}
                            </button>

                            {/* Revoke Vote Button */}
                            {v.has_voted && (
                              <button
                                type="button"
                                onClick={() => {
                                  setPendingConfirm({
                                    title: `Revoke Vote for "${v.name}" (${v.id})?`,
                                    description: `This will eliminate this voter's recorded vote (${v.casted_vote || 'tracked ballot'}) from live and published tallies and total ballot counts, resetting their status back to Pending so they can cast their ballot again. Voter account details and credentials will remain safe.`,
                                    confirmLabel: 'Revoke Vote',
                                    tone: 'warning',
                                    onConfirm: () => {
                                      const res = revokeVoterVote(v.id);
                                      if (res.success) {
                                        setToastMsg({ text: `Vote revoked for "${v.name}". Voter can now vote again.`, tone: 'success' });
                                      } else {
                                        setToastMsg({ text: res.error || 'Failed to revoke vote.', tone: 'error' });
                                      }
                                    },
                                  });
                                }}
                                className="px-2.5 py-1 bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded text-[10px] font-semibold hover:bg-amber-500/30 active:scale-95 transition-transform duration-150 inline-flex items-center gap-1"
                                title="Eliminate cast votes and allow this voter to vote again"
                              >
                                <RotateCcw className="w-3 h-3" /> Revoke Vote
                              </button>
                            )}

                            {/* Edit Voter Button */}
                            <button
                              type="button"
                              onClick={() => openEditModal(v)}
                              className="px-2.5 py-1 bg-white/20 text-white rounded text-[10px] hover:bg-white/30 active:scale-95 transition-transform duration-150 inline-flex items-center gap-1"
                              title="Edit voter details in separate popup card"
                            >
                              <Edit2 className="w-3 h-3" /> Edit
                            </button>

                            {/* Delete Voter Button */}
                            <button
                              type="button"
                              onClick={() => {
                                setPendingConfirm({
                                  title: `Delete Voter "${v.name}"?`,
                                  description: v.has_voted
                                    ? `Permanently removes voter ${v.id} and decrements all candidate votes recorded in their casted ballot (${v.casted_vote || 'tracked ballot'}).`
                                    : `Permanently removes voter ${v.id} from the voter registry.`,
                                  confirmLabel: 'Delete Voter',
                                  tone: 'danger',
                                  onConfirm: () => {
                                    deleteVoterRecord(v.id);
                                    setToastMsg({ text: `Voter "${v.name}" deleted.`, tone: 'success' });
                                  },
                                });
                              }}
                              className="px-2.5 py-1 bg-rose-500/20 text-rose-300 rounded text-[10px] hover:bg-rose-500/30 active:scale-95 transition-transform duration-150 inline-flex items-center gap-1"
                            >
                              <Trash2 className="w-3 h-3" /> Delete
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Sub-Tab 3: Seats & Candidates Manager (Full CRUD) */}
      {adminTab === 'manager' && (
        <div className="space-y-6">
          {/* Seats CRUD */}
          <div className="backdrop-blur-md bg-white/[0.04] rounded-2xl border border-white/20 p-6 shadow-[0_8px_32px_0_rgba(0,0,0,0.36)] space-y-4">
            <h3 className="font-bold text-base font-editorial text-white">{editingSeatId ? 'Edit Seat' : 'Add Executive Seat'}</h3>
            <form onSubmit={handleSaveSeat} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-[10px] font-semibold text-slate-400 uppercase mb-1">Seat Title</label>
                <input 
                  type="text" 
                  value={seatTitle} 
                  onChange={e => setSeatTitle(e.target.value)} 
                  placeholder="President" 
                  required
                  className="w-full px-3.5 py-2.5 bg-black/40 border border-white/20 rounded-xl text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-slate-400 uppercase mb-1">Display Order</label>
                <input 
                  type="number" 
                  value={seatOrder} 
                  onChange={e => setSeatOrder(Number(e.target.value))} 
                  required
                  className="w-full px-3.5 py-2.5 bg-black/40 border border-white/20 rounded-xl text-xs text-white font-tabular"
                />
              </div>
              <div className="flex items-end">
                <button type="submit" className="w-full py-2.5 bg-white text-black text-xs font-semibold rounded-xl hover:bg-slate-200 shadow-lg">
                  {editingSeatId ? 'Update Seat' : 'Add Seat'}
                </button>
              </div>
            </form>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              {sortedSeats.map(seat => (
                <div key={seat.id} className="p-3 bg-black/30 rounded-xl border border-white/10 flex items-center justify-between">
                  <div>
                    <p className="font-bold text-xs text-white">{seat.title}</p>
                    <p className="text-[10px] text-slate-400">Order: {seat.order}</p>
                  </div>
                  <div className="space-x-1">
                    <button type="button" onClick={() => { setEditingSeatId(seat.id); setSeatTitle(seat.title); setSeatOrder(seat.order); }} className="px-2 py-1 bg-white/20 text-white rounded text-[10px] active:scale-95 transition-transform duration-150">Edit</button>
                    <button
                      type="button"
                      onClick={() => {
                        setPendingConfirm({
                          title: `Delete Seat "${seat.title}"?`,
                          description: 'Permanently removes this executive seat and deactivates its candidates from future ballots.',
                          confirmLabel: 'Delete Seat',
                          tone: 'danger',
                          onConfirm: () => {
                            deleteSeat(seat.id);
                            if (editingSeatId === seat.id) {
                              setEditingSeatId(null);
                              setSeatTitle('');
                              setSeatOrder(1);
                            }
                            setToastMsg({ text: `Seat "${seat.title}" deleted.`, tone: 'success' });
                          },
                        });
                      }}
                      className="px-2 py-1 bg-rose-500/20 text-rose-300 rounded text-[10px] active:scale-95 transition-transform duration-150"
                    >
                      Del
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Candidates CRUD */}
          <div className="backdrop-blur-md bg-white/[0.04] rounded-2xl border border-white/20 p-6 shadow-[0_8px_32px_0_rgba(0,0,0,0.36)] space-y-4">
            <h3 className="font-bold text-base font-editorial text-white">{editingCandId ? 'Edit Candidate' : 'Add Candidate'}</h3>
            <form onSubmit={handleSaveCandidate} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <div>
                <label className="block text-[10px] font-semibold text-slate-400 uppercase mb-1">Candidate Name</label>
                <input 
                  type="text" 
                  value={candName} 
                  onChange={e => setCandName(e.target.value)} 
                  placeholder="Name" 
                  required
                  className="w-full px-3.5 py-2.5 bg-black/40 border border-white/20 rounded-xl text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-slate-400 uppercase mb-1">Executive Seat</label>
                <select
                  value={candSeatId}
                  onChange={e => setCandSeatId(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 bg-black/40 border border-white/20 rounded-xl text-xs text-white"
                >
                  <option value="" className="bg-slate-900">Select Seat</option>
                  {sortedSeats.map(s => <option key={s.id} value={s.id} className="bg-slate-900">{s.title}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-slate-400 uppercase mb-1">Button #</label>
                <input 
                  type="number" 
                  value={candButtonNo} 
                  onChange={e => setCandButtonNo(Number(e.target.value))} 
                  required
                  className="w-full px-3.5 py-2.5 bg-black/40 border border-white/20 rounded-xl text-xs text-white font-tabular"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-slate-400 uppercase mb-1">Manifesto</label>
                <input 
                  type="text" 
                  value={candManifesto} 
                  onChange={e => setCandManifesto(e.target.value)} 
                  placeholder="Manifesto"
                  className="w-full px-3.5 py-2.5 bg-black/40 border border-white/20 rounded-xl text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-slate-400 uppercase mb-1">Profile Picture URL (Drive)</label>
                <div className="flex gap-2">
                  <input 
                    type="url" 
                    value={candProfileUrl} 
                    onChange={e => setCandProfileUrl(e.target.value)} 
                    placeholder="https://drive.google.com/..."
                    className="w-full px-3.5 py-2.5 bg-black/40 border border-white/20 rounded-xl text-xs text-white"
                  />
                  <button type="submit" className="px-4 py-2.5 bg-white text-black text-xs font-semibold rounded-xl hover:bg-slate-200 shrink-0 shadow-lg">
                    {editingCandId ? 'Update' : 'Add'}
                  </button>
                </div>
              </div>
            </form>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              {Object.values(candidates).map(c => {
                const seatObj = seats[c.seat_id];
                return (
                  <div key={c.id} className="p-3 bg-black/30 rounded-xl border border-white/10 flex items-center justify-between gap-3">
                    <CandidateAvatar url={c.profile_image_url} name={c.name} size="sm" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-tabular font-bold px-1.5 py-0.5 rounded bg-white/20 text-white text-[10px]">#{c.button_no}</span>
                        <p className="font-bold text-xs text-white truncate">{c.name}</p>
                      </div>
                      <p className="text-[10px] text-slate-400 truncate">Seat: {seatObj?.title}</p>
                    </div>
                    <div className="space-x-1 shrink-0">
                      <button type="button" onClick={() => { setEditingCandId(c.id); setCandName(c.name); setCandSeatId(c.seat_id); setCandButtonNo(c.button_no); setCandManifesto(c.manifesto || ''); setCandProfileUrl(c.profile_image_url || ''); }} className="px-2 py-1 bg-white/20 text-white rounded text-[10px] active:scale-95 transition-transform duration-150">Edit</button>
                      <button
                        type="button"
                        onClick={() => {
                          setPendingConfirm({
                            title: `Delete Candidate "${c.name}"?`,
                            description: 'Removes this candidate while keeping every existing candidate index slot locked so votes never transfer to another candidate.',
                            confirmLabel: 'Delete Candidate',
                            tone: 'danger',
                            onConfirm: () => {
                              deleteCandidate(c.id);
                              if (editingCandId === c.id) {
                                setEditingCandId(null);
                                setCandName('');
                                setCandManifesto('');
                                setCandProfileUrl('');
                              }
                              setToastMsg({ text: `Candidate "${c.name}" deleted.`, tone: 'success' });
                            },
                          });
                        }}
                        className="px-2 py-1 bg-rose-500/20 text-rose-300 rounded text-[10px] active:scale-95 transition-transform duration-150"
                      >
                        Del
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Sub-Tab 4: Election Controls */}
      {adminTab === 'controls' && (
        <div className="backdrop-blur-md bg-white/[0.04] rounded-2xl border border-white/20 p-6 shadow-[0_8px_32px_0_rgba(0,0,0,0.36)] space-y-6">
          <h3 className="font-bold text-base font-editorial text-white">Election Lifecycle Controls</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-5 rounded-xl border border-white/10 bg-black/30 space-y-3">
              <h4 className="font-bold text-sm text-white">Status: {meta.status}</h4>
              <button
                type="button"
                onClick={() => {
                  const next = meta.status === 'OPEN' ? 'CLOSED' : 'OPEN';
                  toggleElectionStatus(next);
                  setToastMsg({ text: `Election is now ${next}.`, tone: 'success' });
                }}
                className={`w-full py-2.5 rounded-xl text-xs font-semibold text-white active:scale-95 transition-transform duration-150 ${meta.status === 'OPEN' ? 'bg-rose-600' : 'bg-emerald-600'}`}
              >
                {meta.status === 'OPEN' ? 'Close Election' : 'Open Election'}
              </button>
            </div>

            <div className="p-5 rounded-xl border border-white/10 bg-black/30 space-y-3">
              <h4 className="font-bold text-sm text-white">Flush Batch Tallies</h4>
              <button
                type="button"
                onClick={() => {
                  forcePublish();
                  setToastMsg({ text: 'Pending batch tallies flushed to live board.', tone: 'success' });
                }}
                className="w-full py-2.5 bg-white text-black text-xs font-semibold rounded-xl hover:bg-slate-200 active:scale-95 transition-transform duration-150"
              >
                Force Publish Batch
              </button>
            </div>

            <div className="p-5 rounded-xl border border-white/10 bg-black/30 space-y-3">
              <h4 className="font-bold text-sm text-white">Total Voter Count &amp; In-Person Cast</h4>
              <p className="text-[11px] text-slate-400">
                Set combined eligible voters (<span className="font-mono text-slate-300">meta/total_voters</span>) and manual in-person cast count (<span className="font-mono text-slate-300">meta/in_person_votes_cast</span>) for the summary strip.
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const parsed = Math.floor(Number(settingsTotalVoters));
                  if (!Number.isFinite(parsed) || parsed < 0) {
                    setToastMsg({ text: 'Enter a valid non-negative voter count.', tone: 'error' });
                    return;
                  }
                  updateTotalVoters(parsed);
                  setToastMsg({ text: `Total voter count updated to ${parsed}.`, tone: 'success' });
                }}
                className="flex items-center gap-2"
              >
                <label className="text-[11px] text-slate-300 w-24 shrink-0">Total Voters</label>
                <input
                  type="number"
                  min={0}
                  value={settingsTotalVoters}
                  onChange={e => setSettingsTotalVoters(e.target.value)}
                  className="w-full px-3 py-2 bg-black/40 border border-white/20 rounded-xl text-xs text-white font-tabular focus:border-amber-400 focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-black text-xs font-semibold rounded-xl shrink-0 cursor-pointer active:scale-95 transition-transform"
                >
                  Save
                </button>
              </form>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const parsed = Math.floor(Number(settingsInPersonCast));
                  if (!Number.isFinite(parsed) || parsed < 0) {
                    setToastMsg({ text: 'Enter a valid non-negative in-person cast count.', tone: 'error' });
                    return;
                  }
                  updateInPersonVotesCast(parsed);
                  setToastMsg({ text: `In-person cast count updated to ${parsed}.`, tone: 'success' });
                }}
                className="flex items-center gap-2"
              >
                <label className="text-[11px] text-slate-300 w-24 shrink-0">In-Person Cast</label>
                <input
                  type="number"
                  min={0}
                  value={settingsInPersonCast}
                  onChange={e => setSettingsInPersonCast(e.target.value)}
                  className="w-full px-3 py-2 bg-black/40 border border-white/20 rounded-xl text-xs text-white font-tabular focus:border-amber-400 focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-black text-xs font-semibold rounded-xl shrink-0 cursor-pointer active:scale-95 transition-transform"
                >
                  Save
                </button>
              </form>
              <div className="flex items-center justify-between text-[11px] pt-1 border-t border-white/10 text-slate-300 font-tabular">
                <span>Voted: <strong className="text-white">{totalCombinedVoted}</strong></span>
                <span>Left: <strong className="text-amber-300">{remainingVotersCount}</strong></span>
                <span>Turnout: <strong className="text-emerald-300">{combinedTurnoutPct}%</strong></span>
              </div>
            </div>

            <div className="p-5 rounded-xl border border-white/10 bg-black/30 space-y-3">
              <h4 className="font-bold text-sm text-white">Export Report</h4>
              <button type="button" onClick={() => {
                const report = {
                  meta,
                  postalVotersCount: postalVotersList.length,
                  inPersonVotesCount: inPersonVotesList.length,
                  total_voters: effectiveTotalVoters,
                  evm_pending_count: meta.evm_pending_count,
                };
                const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'election_report.json';
                a.click();
              }} className="w-full py-2.5 bg-emerald-600 text-white text-xs font-semibold rounded-xl hover:bg-emerald-700">
                Export JSON
              </button>
            </div>

            <div className="p-5 rounded-xl border border-white/10 bg-black/30 space-y-3">
              <h4 className="font-bold text-sm text-white">Firebase RTDB Sync</h4>
              <p className="text-[11px] text-slate-400">Push all local seats, candidates, voters, and tallies to Firebase Realtime Database.</p>
              <button 
                type="button"
                onClick={async () => {
                  setSyncing(true);
                  setSyncResult(null);
                  const res = await syncLocalDataToRTDB();
                  setSyncing(false);
                  setSyncResult(res);
                }} 
                disabled={syncing}
                className="w-full py-2.5 bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xs font-semibold rounded-xl hover:opacity-90 disabled:opacity-50 shadow-lg flex items-center justify-center gap-2"
              >
                {syncing ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    Syncing to RTDB...
                  </>
                ) : (
                  <>
                    <Database className="w-4 h-4" />
                    Sync Local Data to RTDB
                  </>
                )}
              </button>

              {syncResult && (
                <div className={`p-3 rounded-xl text-xs border space-y-1 ${
                  syncResult.success ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' : 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                }`}>
                  <p className="font-bold flex items-center gap-1.5">
                    {syncResult.success ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                    {syncResult.success ? 'Sync Successful!' : 'Sync Failed'}
                  </p>
                  {!syncResult.success && (
                    <div className="text-[11px] space-y-0.5 opacity-90">
                      <p><strong>Error:</strong> {syncResult.error}</p>
                      <p><strong>Details:</strong> {syncResult.details}</p>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="p-5 rounded-xl border border-white/10 bg-black/30 space-y-3 sm:col-span-2">
              <h4 className="font-bold text-sm text-white">Admin Access Security</h4>
              <p className="text-[11px] text-slate-400">
                Stored inside <span className="font-mono text-slate-300">meta/pin</span> and <span className="font-mono text-slate-300">meta/s_question</span> in Firebase RTDB.
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (settingsPin.trim().length < 4) {
                    setToastMsg({ text: 'Admin PIN must be at least 4 characters.', tone: 'error' });
                    return;
                  }
                  updateAdminSecurity(settingsPin, settingsSQuestion);
                  setToastMsg({ text: 'Admin PIN and security answer updated in database.', tone: 'success' });
                }}
                className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
              >
                <div>
                  <label className="block text-[10px] font-semibold text-slate-400 uppercase mb-1">Admin Login PIN</label>
                  <input
                    type="text"
                    minLength={4}
                    maxLength={12}
                    value={settingsPin}
                    onChange={e => setSettingsPin(e.target.value)}
                    placeholder="Admin PIN"
                    required
                    className="w-full px-3 py-2 bg-black/40 border border-white/20 rounded-xl text-xs text-white font-tabular"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-400 uppercase mb-1">Childhood Name Answer</label>
                  <input
                    type="text"
                    value={settingsSQuestion}
                    onChange={e => setSettingsSQuestion(e.target.value)}
                    placeholder="Portal developer childhood name"
                    className="w-full px-3 py-2 bg-black/40 border border-white/20 rounded-xl text-xs text-white"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 bg-white text-black text-xs font-semibold rounded-xl hover:bg-slate-200 active:scale-95 transition-transform duration-150"
                >
                  Save Security Settings
                </button>
              </form>
            </div>

            <div className="p-5 rounded-xl border border-rose-500/30 bg-rose-950/20 space-y-3">
              <h4 className="font-bold text-sm text-rose-300">System Reset (Clear All Votes)</h4>
              <p className="text-[11px] text-slate-400">Zeroes out all vote tallies, ballot counts, and resets all voter voting statuses back to pending.</p>
              <button
                type="button"
                onClick={() => {
                  setPendingConfirm({
                    title: 'Reset Entire Election System?',
                    description: 'Zeroes out all vote tallies and ballot counts, resets all voter statuses to Pending, and clears every casted_vote record while keeping voter accounts, seats, and candidates. This cannot be undone.',
                    confirmLabel: 'Confirm System Reset',
                    tone: 'danger',
                    onConfirm: async () => {
                      await resetElectionSystem();
                      setToastMsg({ text: 'Election system has been reset and synced.', tone: 'success' });
                    },
                  });
                }}
                className="w-full py-2.5 bg-rose-600 text-white text-xs font-semibold rounded-xl hover:bg-rose-700 shadow-lg cursor-pointer active:scale-95 transition-transform duration-150"
              >
                Reset Entire System
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Non-blocking Toast Banner */}
      {toastMsg && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 max-w-sm backdrop-blur-xl rounded-2xl border px-4 py-3 shadow-2xl flex items-center gap-3 text-xs font-medium ${
            toastMsg.tone === 'error'
              ? 'bg-rose-950/90 border-rose-400/30 text-rose-200'
              : 'bg-[#141821]/95 border-emerald-400/30 text-emerald-200'
          }`}
        >
          {toastMsg.tone === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span className="flex-1">{toastMsg.text}</span>
          <button
            type="button"
            onClick={() => setToastMsg(null)}
            aria-label="Dismiss notification"
            className="text-slate-400 hover:text-white p-1"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Dedicated Separate Popup Card: Edit Voter Details Modal */}
      {editingModalVoter && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setEditingModalVoter(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-voter-title"
            onClick={e => e.stopPropagation()}
            className="w-full max-w-lg backdrop-blur-xl bg-[#141821]/95 border border-white/20 rounded-3xl p-6 shadow-2xl text-white space-y-5"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/30 flex items-center justify-center">
                  <Edit2 className="w-4 h-4" />
                </div>
                <div>
                  <h3 id="edit-voter-title" className="text-base font-bold font-editorial text-white">Edit Voter Details</h3>
                  <p className="text-xs text-slate-400">Modify member information, voting channel, or credentials</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingModalVoter(null)}
                aria-label="Close edit dialog"
                className="text-slate-400 hover:text-white p-1 rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateModalVoter} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[10px] font-semibold text-slate-400 uppercase mb-1">Voting ID</label>
                  <input
                    type="text"
                    value={editingModalVoter.id}
                    disabled
                    className="w-full px-3.5 py-2.5 bg-white/5 border border-white/10 rounded-xl text-xs text-slate-400 font-tabular cursor-not-allowed select-none"
                  />
                  <span className="text-[10px] text-slate-500 mt-1 block">Primary key (cannot be modified)</span>
                </div>

                <div>
                  <label className="block text-[10px] font-semibold text-slate-400 uppercase mb-1">Secret PIN</label>
                  <input
                    type="text"
                    value={modalPin}
                    onChange={e => setModalPin(e.target.value)}
                    placeholder="PIN"
                    required
                    className="w-full px-3.5 py-2.5 bg-black/40 border border-white/20 rounded-xl text-xs text-white font-tabular focus:border-amber-400 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-semibold text-slate-400 uppercase mb-1">Member Full Name</label>
                <input
                  type="text"
                  value={modalName}
                  onChange={e => setModalName(e.target.value)}
                  placeholder="Full Name"
                  required
                  className="w-full px-3.5 py-2.5 bg-black/40 border border-white/20 rounded-xl text-xs text-white focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[10px] font-semibold text-slate-400 uppercase mb-1">
                  Profile Photo URL (Google Drive Public Link or Direct Image URL)
                </label>
                <div className="flex items-center gap-3">
                  <VoterAvatar
                    voter={{
                      ...editingModalVoter,
                      name: modalName || editingModalVoter.name,
                      pr_url: modalPrUrl.trim() || undefined,
                    }}
                    size="sm"
                  />
                  <input
                    type="url"
                    value={modalPrUrl}
                    onChange={e => setModalPrUrl(e.target.value)}
                    placeholder="https://drive.google.com/file/d/... or direct image URL"
                    className="w-full px-3.5 py-2.5 bg-black/40 border border-white/20 rounded-xl text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  Stored as <span className="font-mono text-slate-300">pr_url</span> in <span className="font-mono text-slate-300">voters/postal/{editingModalVoter.id}</span>. Leave blank to show initials.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 p-3.5 rounded-2xl bg-white/5 border border-white/10">
                <div className="space-y-2">
                  <label className="block text-[10px] font-semibold text-slate-400 uppercase mb-1">Voter Country</label>
                  <select
                    value={modalCountryChoice}
                    onChange={e => {
                      const nextChoice = e.target.value;
                      setModalCountryChoice(nextChoice);
                      if (nextChoice !== 'Others') {
                        setModalCustomCountry('');
                      }
                      if (nextChoice) {
                        setModalContact(prev => applyDialCodeToContact(prev, nextChoice));
                      }
                    }}
                    required
                    className="w-full px-3.5 py-2.5 bg-black/40 border border-white/20 rounded-xl text-xs text-white focus:border-amber-400 focus:outline-none"
                  >
                    <option value="" className="bg-slate-900">Select Country</option>
                    {POSTAL_COUNTRY_PRESETS.map(item => (
                      <option key={item.name} value={item.name} className="bg-slate-900">
                        {item.name} ({item.dialCode})
                      </option>
                    ))}
                    <option value="Others" className="bg-slate-900">Others</option>
                  </select>
                  {modalCountryChoice === 'Others' && (
                    <input
                      type="text"
                      value={modalCustomCountry}
                      onChange={e => setModalCustomCountry(e.target.value)}
                      placeholder="Enter country name"
                      required
                      className="w-full px-3.5 py-2.5 bg-black/40 border border-amber-400/40 rounded-xl text-xs text-white focus:border-amber-400 focus:outline-none"
                    />
                  )}
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-400 uppercase mb-1">WhatsApp Contact</label>
                  <input
                    type="tel"
                    value={modalContact}
                    onChange={e => setModalContact(e.target.value)}
                    placeholder="+966 5X XXX XXXX"
                    required
                    className="w-full px-3.5 py-2.5 bg-black/40 border border-white/20 rounded-xl text-xs text-white font-tabular focus:border-amber-400 focus:outline-none"
                  />
                </div>
              </div>

              {editingModalVoter.has_voted && (
                <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-between gap-3 text-xs">
                  <div className="space-y-0.5">
                    <p className="font-semibold text-amber-200">Ballot Already Cast</p>
                    <p className="text-[11px] text-amber-300/80">To eliminate cast votes and allow this voter to vote again, use Revoke Vote.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const v = editingModalVoter;
                      setEditingModalVoter(null);
                      setPendingConfirm({
                        title: `Revoke Vote for "${v.name}" (${v.id})?`,
                        description: `This will eliminate this voter's recorded vote (${v.casted_vote || 'tracked ballot'}) from live and published tallies and total ballot counts, resetting their status back to Pending so they can cast their ballot again.`,
                        confirmLabel: 'Revoke Vote',
                        tone: 'warning',
                        onConfirm: () => {
                          const res = revokeVoterVote(v.id);
                          if (res.success) {
                            setToastMsg({ text: `Vote revoked for "${v.name}". Voter can now vote again.`, tone: 'success' });
                          } else {
                            setToastMsg({ text: res.error || 'Failed to revoke vote.', tone: 'error' });
                          }
                        },
                      });
                    }}
                    className="shrink-0 px-3 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 rounded-xl text-xs font-semibold inline-flex items-center gap-1 active:scale-95 transition-transform"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Revoke Vote
                  </button>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setEditingModalVoter(null)}
                  className="px-4 py-2.5 rounded-xl border border-white/20 bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-200 active:scale-95 transition-transform"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xs font-semibold hover:opacity-90 shadow-lg active:scale-95 transition-transform"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* In-App Glassmorphic Confirmation Modal */}
      {pendingConfirm && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => {
            if (!confirmBusy) setPendingConfirm(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md backdrop-blur-xl bg-[#141821]/95 border border-white/20 rounded-3xl p-6 shadow-2xl text-white space-y-5"
          >
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 border ${
                  pendingConfirm.tone === 'warning'
                    ? 'bg-amber-500/20 border-amber-400/30 text-amber-300'
                    : 'bg-rose-500/20 border-rose-400/30 text-rose-300'
                }`}
              >
                <AlertCircle className="w-5 h-5" />
              </div>
              <div className="flex-1 space-y-1.5">
                <h3 className="text-base font-bold font-editorial text-white">{pendingConfirm.title}</h3>
                <p className="text-xs text-slate-300 leading-relaxed">{pendingConfirm.description}</p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-white/10">
              <button
                type="button"
                disabled={confirmBusy}
                onClick={() => setPendingConfirm(null)}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-white/20 bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-200 disabled:opacity-50 active:scale-95 transition-transform duration-150"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={confirmBusy}
                onClick={async () => {
                  try {
                    setConfirmBusy(true);
                    await pendingConfirm.onConfirm();
                    setPendingConfirm(null);
                  } catch (err: any) {
                    setToastMsg({ text: err?.message || 'Action failed. Please try again.', tone: 'error' });
                  } finally {
                    setConfirmBusy(false);
                  }
                }}
                className={`min-h-[40px] px-5 py-2 rounded-xl text-xs font-semibold text-white shadow-lg disabled:opacity-50 active:scale-95 transition-transform duration-150 flex items-center gap-2 ${
                  pendingConfirm.tone === 'warning'
                    ? 'bg-amber-600 hover:bg-amber-700'
                    : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {confirmBusy && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                <span>{pendingConfirm.confirmLabel}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ==========================================
// FIREBASE CONFIG MODAL
// ==========================================
function FirebaseConfigModal({ config, onClose, onSave }: {
  config: any;
  onClose: () => void;
  onSave: (cfg: any) => void;
}) {
  const [apiKey, setApiKey] = useState(config.apiKey || '');
  const [databaseURL, setDatabaseURL] = useState(config.databaseURL || '');
  const [projectId, setProjectId] = useState(config.projectId || '');

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-md z-50 flex items-center justify-center p-4">
      <div className="backdrop-blur-xl bg-white/[0.06] rounded-2xl border border-white/20 max-w-md w-full p-6 shadow-[0_8px_32px_0_rgba(0,0,0,0.5)] space-y-6 text-white">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <h3 className="font-bold text-lg font-editorial">Firebase RTDB Settings</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
        </div>

        <form onSubmit={(e) => { e.preventDefault(); onSave({ apiKey, databaseURL, projectId, configured: true }); }} className="space-y-4">
          <div>
            <label className="block text-[10px] font-semibold text-slate-400 uppercase mb-1">API Key</label>
            <input type="text" value={apiKey} onChange={e => setApiKey(e.target.value)} className="w-full px-3 py-2 bg-black/40 border border-white/20 rounded-xl text-xs text-white" />
          </div>
          <div>
            <label className="block text-[10px] font-semibold text-slate-400 uppercase mb-1">Database URL</label>
            <input type="text" value={databaseURL} onChange={e => setDatabaseURL(e.target.value)} className="w-full px-3 py-2 bg-black/40 border border-white/20 rounded-xl text-xs text-white" />
          </div>
          <div>
            <label className="block text-[10px] font-semibold text-slate-400 uppercase mb-1">Project ID</label>
            <input type="text" value={projectId} onChange={e => setProjectId(e.target.value)} className="w-full px-3 py-2 bg-black/40 border border-white/20 rounded-xl text-xs text-white" />
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-white/10">
            <button type="button" onClick={onClose} className="px-4 py-2 border border-white/20 text-xs font-semibold rounded-xl">Cancel</button>
            <button type="submit" className="px-5 py-2 bg-emerald-600 text-white text-xs font-semibold rounded-xl hover:bg-emerald-700">Save</button>
          </div>
        </form>
      </div>
    </div>
  );
}
