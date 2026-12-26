/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getDatabase, ref, set, onValue, remove } from 'firebase/database';
import { getAnalytics, isSupported } from 'firebase/analytics';
import firebaseConfig from '../../firebase-applet-config.json';

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

// Initialize Analytics if supported
isSupported().then((supported) => {
  if (supported) {
    try {
      getAnalytics(app);
    } catch (e) {
      console.warn('Analytics init warning:', e);
    }
  }
});

const cfg = firebaseConfig as any;
const defaultRTDBURL = `https://${cfg.projectId || 'kalaigobindapur-youth-club'}-default-rtdb.asia-southeast1.firebasedatabase.app`;
const databaseURL = cfg.databaseURL || defaultRTDBURL;

export const rtdb = getDatabase(app, databaseURL);

// Connection state tracking
let isRTDBConnected = false;
const connectionListeners: ((status: boolean) => void)[] = [];

export function addConnectionListener(cb: (status: boolean) => void) {
  connectionListeners.push(cb);
  cb(isRTDBConnected);
  return () => {
    const idx = connectionListeners.indexOf(cb);
    if (idx >= 0) connectionListeners.splice(idx, 1);
  };
}

export function getConnectionStatus(): boolean {
  return isRTDBConnected;
}

try {
  const connectedRef = ref(rtdb, '.info/connected');
  onValue(connectedRef, (snap) => {
    isRTDBConnected = snap.val() === true;
    connectionListeners.forEach(cb => cb(isRTDBConnected));
  });
} catch (e) {
  console.warn('RTDB .info/connected listener error:', e);
}

export interface Seat {
  id: string;
  title: string;
  order: number;
}

export interface Candidate {
  id: string;
  name: string;
  seat_id: string;
  button_no: number;
  manifesto?: string;
  profile_image_url?: string;
}

export interface CandidateIndexEntry {
  index: number;
  cand_number: number;
  cand_id: string;
  active: boolean;
}

export interface Voter {
  id: string;
  name: string;
  is_postal: boolean;
  pin: string;
  has_voted: boolean;
  voter_country?: string;
  voter_contact?: string;
  pr_url?: string;
  channel?: 'EVM' | 'POSTAL';
  voted_at?: string;
  casted_vote?: string;
}

/**
 * Lightweight 2-field schema stored at `voters/in-person/{voter_number}`
 * designed directly for ESP-8266 hardware EVM writes.
 */
export interface InPersonVote {
  voter_number: number;
  casted_vote: string;
}

export interface ElectionMeta {
  club_name: string;
  status: 'OPEN' | 'CLOSED';
  total_voters: number;
  total_ballots_cast: number;
  total_evm_ballots_cast: number;
  total_postal_ballots_cast: number;
  in_person_votes_cast?: number;
  next_evm_voter_number: number;
  last_published_at_vote: number;
  last_published_at_evm_vote: number;
  evm_pending_count: number;
  pin: string;
  s_question: string;
}

export interface BoothSession {
  unlocked: boolean;
  active_voter_id: string | null;
  current_seat_index: number;
}

const DEFAULT_SEATS: Record<string, Seat> = {
  seat_1: { id: 'seat_1', title: 'President', order: 1 },
  seat_2: { id: 'seat_2', title: 'General Secretary', order: 2 },
  seat_3: { id: 'seat_3', title: 'Treasurer', order: 3 },
  seat_4: { id: 'seat_4', title: 'Sports Secretary', order: 4 },
  seat_5: { id: 'seat_5', title: 'Cultural Secretary', order: 5 },
  seat_6: { id: 'seat_6', title: 'Assistant Secretary', order: 6 },
};

const DEFAULT_CANDIDATES: Record<string, Candidate> = {
  cand_01: { id: 'cand_01', name: 'Subrata Mukherjee', seat_id: 'seat_1', button_no: 1, manifesto: 'Expanding youth skill workshops.' },
  cand_02: { id: 'cand_02', name: 'Anirban Chatterjee', seat_id: 'seat_1', button_no: 2, manifesto: 'Revitalizing annual club sports.' },
  cand_03: { id: 'cand_03', name: 'Tanmoy Paul', seat_id: 'seat_2', button_no: 3, manifesto: 'Transparent ledger & member welfare.' },
  cand_04: { id: 'cand_04', name: 'Debasish Roy', seat_id: 'seat_2', button_no: 4, manifesto: 'Strengthening diaspora connections.' },
  cand_05: { id: 'cand_05', name: 'Sourav Ganguly Jr.', seat_id: 'seat_3', button_no: 5, manifesto: 'Modernizing club library.' },
  cand_06: { id: 'cand_06', name: 'Arijit Sen', seat_id: 'seat_3', button_no: 6, manifesto: 'Financial sustainability.' },
  cand_07: { id: 'cand_07', name: 'Prasenjit Das', seat_id: 'seat_4', button_no: 7, manifesto: 'Floodlight football academy.' },
  cand_08: { id: 'cand_08', name: 'Rohan Biswas', seat_id: 'seat_4', button_no: 8, manifesto: 'Inter-club athletics championship.' },
  cand_09: { id: 'cand_09', name: 'Koushik Bhattacharya', seat_id: 'seat_5', button_no: 9, manifesto: 'Durga Puja & cultural fest grandeur.' },
  cand_10: { id: 'cand_10', name: 'Sayan Majumder', seat_id: 'seat_5', button_no: 10, manifesto: 'Drama club & musical series.' },
  cand_11: { id: 'cand_11', name: 'Amitava Ghosh', seat_id: 'seat_6', button_no: 11, manifesto: 'Seamless sub-committee coordination.' },
  cand_12: { id: 'cand_12', name: 'Niladri Sarkar', seat_id: 'seat_6', button_no: 12, manifesto: 'Blood donation & health camps.' },
  cand_13: { id: 'cand_13', name: 'Bappaditya Roy', seat_id: 'seat_6', button_no: 13, manifesto: 'Tree plantation drives.' },
  cand_14: { id: 'cand_14', name: 'Prosenjit Mukherjee', seat_id: 'seat_6', button_no: 14, manifesto: 'Youth mentorship seminars.' },
};

const DEFAULT_POSTAL_VOTERS: Record<string, Voter> = {
  'KYC-201': { id: 'KYC-201', name: 'Sudipto Banerjee', is_postal: true, voter_country: 'United Arab Emirates', voter_contact: '+971500000201', pin: '889900', has_voted: true, channel: 'POSTAL', voted_at: '2026-03-30T09:12:00Z', casted_vote: '0,1,1,0,0,1,1,0,0,1,0,0,1,0' },
  'KYC-202': { id: 'KYC-202', name: 'Ayan Mukherjee', is_postal: true, voter_country: 'United Kingdom', voter_contact: '+447700900202', pin: '112233', has_voted: true, channel: 'POSTAL', voted_at: '2026-03-30T09:45:00Z', casted_vote: '0,1,0,1,0,1,0,1,0,1,0,0,0,1' },
  'KYC-203': { id: 'KYC-203', name: 'Debojyoti Ray', is_postal: true, voter_country: 'Singapore', voter_contact: '+6581000203', pin: '445566', has_voted: false },
  'KYC-204': { id: 'KYC-204', name: 'Arnab Kundu', is_postal: true, voter_country: 'United States', voter_contact: '+12025550204', pin: '778899', has_voted: false },
  'KYC-205': { id: 'KYC-205', name: 'Soumitra Guha', is_postal: true, voter_country: 'Canada', voter_contact: '+14165550205', pin: '334455', has_voted: false },
};

const DEFAULT_IN_PERSON_VOTES: Record<string, InPersonVote> = {
  '1': { voter_number: 1, casted_vote: '1,0,1,0,1,0,1,0,1,0,1,0,0,0' },
  '2': { voter_number: 2, casted_vote: '1,0,1,0,1,0,1,0,1,0,1,0,0,0' },
  '3': { voter_number: 3, casted_vote: '0,1,1,0,1,0,1,0,1,0,0,1,0,0' },
};

const DEFAULT_META: ElectionMeta = {
  club_name: 'Kalaigobindopur Youth Club',
  status: 'OPEN',
  total_voters: 10,
  total_ballots_cast: 5,
  total_evm_ballots_cast: 3,
  total_postal_ballots_cast: 2,
  next_evm_voter_number: 4,
  last_published_at_vote: 5,
  last_published_at_evm_vote: 3,
  evm_pending_count: 0,
  pin: '1234',
  s_question: '',
};

const DEFAULT_LIVE_TALLIES: Record<string, number> = {
  cand_01: 2, cand_02: 3,
  cand_03: 4, cand_04: 1,
  cand_05: 3, cand_06: 2,
  cand_07: 4, cand_08: 1,
  cand_09: 3, cand_10: 2,
  cand_11: 2, cand_12: 1, cand_13: 1, cand_14: 1,
};

const DEFAULT_PUBLISHED_TALLIES: Record<string, number> = {
  ...DEFAULT_LIVE_TALLIES,
};

const DEFAULT_EVM_PENDING_TALLIES: Record<string, number> = {};

const DEFAULT_BOOTH_SESSION: BoothSession = {
  unlocked: false,
  active_voter_id: null,
  current_seat_index: 0,
};

function buildDefaultCandidateIndexMap(candidatesMap: Record<string, Candidate>): CandidateIndexEntry[] {
  return Object.values(candidatesMap)
    .sort((a, b) => a.button_no - b.button_no)
    .map((c, idx) => ({
      index: idx,
      cand_number: c.button_no,
      cand_id: c.id,
      active: true,
    }));
}

function normalizeVoterRecord(raw: any): { voter: Voter; migrated: boolean } {
  const hasLegacyMode = raw && typeof raw === 'object' && 'mode' in raw;
  const hasBooleanFlag = raw && typeof raw.is_postal === 'boolean';

  const cleanVoter: Voter = {
    id: String(raw?.id ?? ''),
    name: String(raw?.name ?? ''),
    is_postal: true,
    pin: String(raw?.pin ?? ''),
    has_voted: Boolean(raw?.has_voted),
  };

  const country = typeof raw?.voter_country === 'string' ? raw.voter_country.trim() : '';
  const contact = typeof raw?.voter_contact === 'string' ? raw.voter_contact.trim() : '';
  const prUrl = typeof raw?.pr_url === 'string' ? raw.pr_url.trim() : '';
  if (country) cleanVoter.voter_country = country;
  if (contact) cleanVoter.voter_contact = contact;
  if (prUrl) cleanVoter.pr_url = prUrl;

  if (cleanVoter.has_voted) {
    cleanVoter.channel = 'POSTAL';
  }
  if (typeof raw?.voted_at === 'string' && raw.voted_at) cleanVoter.voted_at = raw.voted_at;
  if (typeof raw?.casted_vote === 'string' && raw.casted_vote) cleanVoter.casted_vote = raw.casted_vote;

  return {
    voter: cleanVoter,
    migrated: Boolean(hasLegacyMode || !hasBooleanFlag || !raw?.is_postal),
  };
}

function normalizeInPersonVote(key: string, raw: any): InPersonVote | null {
  if (!raw || typeof raw !== 'object') return null;
  const num = Number(raw.voter_number ?? key);
  if (!Number.isFinite(num) || num <= 0) return null;
  const voter_number = Math.floor(num);
  const casted_vote = typeof raw.casted_vote === 'string' ? raw.casted_vote.trim() : '';
  return { voter_number, casted_vote };
}

function normalizeVotersTree(rawVal: any): {
  postal: Record<string, Voter>;
  inPerson: Record<string, InPersonVote>;
  migrated: boolean;
} {
  const postal: Record<string, Voter> = {};
  const inPerson: Record<string, InPersonVote> = {};
  let migrated = false;

  if (!rawVal || typeof rawVal !== 'object') {
    return { postal, inPerson, migrated: false };
  }

  const hasNewStructure =
    ('postal' in rawVal && typeof rawVal.postal === 'object') ||
    ('in-person' in rawVal && typeof rawVal['in-person'] === 'object');

  if (hasNewStructure) {
    const rawPostal = rawVal.postal && typeof rawVal.postal === 'object' ? rawVal.postal : {};
    Object.values(rawPostal).forEach((raw: any) => {
      if (!raw || !raw.id || deletedVoterIds.has(String(raw.id))) return;
      const { voter, migrated: itemMigrated } = normalizeVoterRecord(raw);
      if (itemMigrated) migrated = true;
      postal[voter.id] = voter;
    });

    const rawInPerson =
      rawVal['in-person'] && typeof rawVal['in-person'] === 'object'
        ? rawVal['in-person']
        : {};
    Object.entries(rawInPerson).forEach(([key, raw]) => {
      const normalized = normalizeInPersonVote(key, raw);
      if (!normalized) return;
      if (deletedInPersonNumbers.has(normalized.voter_number)) return;
      inPerson[String(normalized.voter_number)] = normalized;
    });
  }

  // Also migrate any legacy flat records at `voters/{id}` into `postal` or `in-person`
  let nextSeq = Object.values(inPerson).reduce((max, entry) => Math.max(max, entry.voter_number), 0) + 1;

  Object.entries(rawVal).forEach(([key, raw]: [string, any]) => {
    if (key === 'postal' || key === 'in-person') return;
    if (!raw || typeof raw !== 'object' || !raw.id) return;
    migrated = true;

    const isPostal =
      typeof raw.is_postal === 'boolean' ? raw.is_postal : raw.mode === 'ABROAD_POSTAL';

    if (isPostal) {
      if (!deletedVoterIds.has(String(raw.id))) {
        const { voter } = normalizeVoterRecord(raw);
        postal[voter.id] = voter;
      }
    } else if (raw.has_voted && typeof raw.casted_vote === 'string' && raw.casted_vote.trim()) {
      const voter_number = nextSeq++;
      if (!deletedInPersonNumbers.has(voter_number)) {
        inPerson[String(voter_number)] = {
          voter_number,
          casted_vote: raw.casted_vote.trim(),
        };
      }
    }
  });

  return { postal, inPerson, migrated };
}

function loadStorage<T>(key: string, defaultVal: T): T {
  try {
    const item = localStorage.getItem(key);
    return item ? JSON.parse(item) : defaultVal;
  } catch {
    return defaultVal;
  }
}

function saveLocalStorage<T>(key: string, val: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(val));
    window.dispatchEvent(new Event('storage_updated'));
  } catch (e) {
    console.error('Storage save error', e);
  }
}

const deletedSeatIds = new Set<string>();
const deletedCandidateIds = new Set<string>();
const deletedVoterIds = new Set<string>();
const deletedInPersonNumbers = new Set<number>();

// Initial local caches
let cachedSeats: Record<string, Seat> = loadStorage('kyc_election_seats', DEFAULT_SEATS);
let cachedCandidates: Record<string, Candidate> = loadStorage('kyc_election_candidates', DEFAULT_CANDIDATES);
let cachedCandidateIndexMap: CandidateIndexEntry[] = loadStorage(
  'kyc_election_candidate_index_map',
  buildDefaultCandidateIndexMap(cachedCandidates)
);

const initialRawPostal = loadStorage<Record<string, any> | null>('kyc_election_postal_voters', null);
const initialRawInPerson = loadStorage<Record<string, any> | null>('kyc_election_in_person_votes', null);
const initialLegacyVoters = loadStorage<Record<string, any> | null>('kyc_election_voters', null);

let cachedPostalVoters: Record<string, Voter>;
let cachedInPersonVotes: Record<string, InPersonVote>;

if (initialRawPostal !== null || initialRawInPerson !== null) {
  const normalized = normalizeVotersTree({
    postal: initialRawPostal || {},
    'in-person': initialRawInPerson || {},
  });
  cachedPostalVoters = normalized.postal;
  cachedInPersonVotes = normalized.inPerson;
} else if (initialLegacyVoters) {
  const normalized = normalizeVotersTree(initialLegacyVoters);
  cachedPostalVoters = normalized.postal;
  cachedInPersonVotes = normalized.inPerson;
  saveLocalStorage('kyc_election_postal_voters', cachedPostalVoters);
  saveLocalStorage('kyc_election_in_person_votes', cachedInPersonVotes);
} else {
  cachedPostalVoters = DEFAULT_POSTAL_VOTERS;
  cachedInPersonVotes = DEFAULT_IN_PERSON_VOTES;
}

function normalizeMetaRecord(raw: any): { meta: ElectionMeta; migrated: boolean } {
  const hasPin = typeof raw?.pin === 'string' && raw.pin.trim().length > 0;
  const hasSQuestion = typeof raw?.s_question === 'string';
  const hasTotalVoters = typeof raw?.total_voters === 'number' && Number.isFinite(raw.total_voters);
  const hasNextEvm = typeof raw?.next_evm_voter_number === 'number' && raw.next_evm_voter_number >= 1;
  const hasEvmCount = typeof raw?.total_evm_ballots_cast === 'number';
  const hasPostalCount = typeof raw?.total_postal_ballots_cast === 'number';
  const hasEvmPendingCount = typeof raw?.evm_pending_count === 'number';
  const hasLastPubEvm = typeof raw?.last_published_at_evm_vote === 'number';

  const evmList = Object.values(cachedInPersonVotes || {});
  const postalList = Object.values(cachedPostalVoters || {});
  const derivedEvmCount = evmList.length;
  const derivedPostalCount = postalList.filter(v => v.has_voted).length;
  const maxEvmNum = evmList.reduce((max, entry) => Math.max(max, entry.voter_number), 0);

  const total_evm_ballots_cast = hasEvmCount ? Math.max(0, Math.floor(raw.total_evm_ballots_cast)) : derivedEvmCount;
  const total_postal_ballots_cast = hasPostalCount ? Math.max(0, Math.floor(raw.total_postal_ballots_cast)) : derivedPostalCount;
  const total_ballots_cast =
    typeof raw?.total_ballots_cast === 'number'
      ? Math.max(0, Math.floor(raw.total_ballots_cast))
      : total_evm_ballots_cast + total_postal_ballots_cast;

  const evm_pending_count = hasEvmPendingCount
    ? Math.max(0, Math.min(2, Math.floor(raw.evm_pending_count)))
    : 0;

  const cleanMeta: ElectionMeta = {
    club_name: typeof raw?.club_name === 'string' && raw.club_name ? raw.club_name : DEFAULT_META.club_name,
    status: raw?.status === 'CLOSED' ? 'CLOSED' : 'OPEN',
    total_voters: hasTotalVoters
      ? Math.max(0, Math.floor(raw.total_voters))
      : Math.max(postalList.length + derivedEvmCount, DEFAULT_META.total_voters),
    total_ballots_cast,
    total_evm_ballots_cast,
    total_postal_ballots_cast,
    ...(typeof raw?.in_person_votes_cast === 'number' && Number.isFinite(raw.in_person_votes_cast)
      ? { in_person_votes_cast: Math.max(0, Math.floor(raw.in_person_votes_cast)) }
      : {}),
    next_evm_voter_number: hasNextEvm
      ? Math.max(maxEvmNum + 1, Math.floor(raw.next_evm_voter_number))
      : maxEvmNum + 1,
    last_published_at_vote: typeof raw?.last_published_at_vote === 'number' ? raw.last_published_at_vote : total_ballots_cast,
    last_published_at_evm_vote: hasLastPubEvm
      ? Math.max(0, Math.floor(raw.last_published_at_evm_vote))
      : Math.max(0, maxEvmNum - evm_pending_count),
    evm_pending_count,
    pin: hasPin ? raw.pin.trim() : DEFAULT_META.pin,
    s_question: hasSQuestion ? raw.s_question : DEFAULT_META.s_question,
  };

  const migrated = Boolean(
    !hasPin ||
      !hasSQuestion ||
      !hasTotalVoters ||
      !hasNextEvm ||
      !hasEvmCount ||
      !hasPostalCount ||
      !hasEvmPendingCount ||
      !hasLastPubEvm
  );

  return { meta: cleanMeta, migrated };
}

const initialMetaLoaded = normalizeMetaRecord(loadStorage('kyc_election_meta', DEFAULT_META));
let cachedMeta: ElectionMeta = initialMetaLoaded.meta;
if (initialMetaLoaded.migrated) {
  try {
    localStorage.setItem('kyc_election_meta', JSON.stringify(cachedMeta));
  } catch {
    // ignore storage quota errors
  }
}

let cachedLiveTallies: Record<string, number> = loadStorage('kyc_election_live_tallies', DEFAULT_LIVE_TALLIES);
let cachedPublishedTallies: Record<string, number> = loadStorage('kyc_election_published_tallies', DEFAULT_PUBLISHED_TALLIES);
let cachedEvmPendingTallies: Record<string, number> = loadStorage('kyc_election_evm_pending_tallies', DEFAULT_EVM_PENDING_TALLIES);
let cachedPaperTallies: Record<string, number> = loadStorage('kyc_election_paper_tallies', {});
let cachedBoothSession: BoothSession = loadStorage('kyc_election_booth_session', DEFAULT_BOOTH_SESSION);

function normalizeIndexMapSnapshot(val: any): CandidateIndexEntry[] {
  const list: CandidateIndexEntry[] = Array.isArray(val) ? val.filter(Boolean) : Object.values(val || {});
  return [...list].sort((a, b) => a.index - b.index);
}

function ensureCandidateIndexMapSync(candidatesMap: Record<string, Candidate>, persistToRTDB = false): CandidateIndexEntry[] {
  let changed = false;
  const map: CandidateIndexEntry[] = cachedCandidateIndexMap.map(entry => ({ ...entry }));
  let maxIdx = map.reduce((max, e) => Math.max(max, e.index), -1);

  Object.values(candidatesMap).forEach(cand => {
    const existing = map.find(e => e.cand_id === cand.id && !deletedCandidateIds.has(cand.id));
    if (existing) {
      if (existing.cand_number !== cand.button_no || !existing.active) {
        existing.cand_number = cand.button_no;
        existing.active = true;
        changed = true;
      }
    } else {
      maxIdx += 1;
      map.push({
        index: maxIdx,
        cand_number: cand.button_no,
        cand_id: cand.id,
        active: true,
      });
      changed = true;
    }
  });

  if (changed) {
    cachedCandidateIndexMap = map;
    saveLocalStorage('kyc_election_candidate_index_map', map);
    if (persistToRTDB) {
      set(ref(rtdb, 'candidate_index_map'), map).catch(e => console.error(e));
    }
  }
  return map;
}

export function initRTDBSync() {
  try {
    onValue(ref(rtdb, 'seats'), (snapshot) => {
      const val = snapshot.val();
      if (val) {
        const filtered: Record<string, Seat> = {};
        Object.values(val as Record<string, Seat>).forEach(s => {
          if (s && s.id && !deletedSeatIds.has(s.id)) filtered[s.id] = s;
        });
        cachedSeats = filtered;
        saveLocalStorage('kyc_election_seats', filtered);
      } else if (!localStorage.getItem('kyc_election_seats') && deletedSeatIds.size === 0) {
        set(ref(rtdb, 'seats'), DEFAULT_SEATS).catch(() => {});
      }
    });

    onValue(ref(rtdb, 'candidates'), (snapshot) => {
      const val = snapshot.val();
      if (val) {
        const filtered: Record<string, Candidate> = {};
        Object.values(val as Record<string, Candidate>).forEach(c => {
          if (c && c.id && !deletedCandidateIds.has(c.id)) filtered[c.id] = c;
        });
        cachedCandidates = filtered;
        saveLocalStorage('kyc_election_candidates', filtered);
        ensureCandidateIndexMapSync(filtered, false);
      } else if (!localStorage.getItem('kyc_election_candidates') && deletedCandidateIds.size === 0) {
        set(ref(rtdb, 'candidates'), DEFAULT_CANDIDATES).catch(() => {});
      }
    });

    onValue(ref(rtdb, 'candidate_index_map'), (snapshot) => {
      const val = snapshot.val();
      if (val) {
        const normalized = normalizeIndexMapSnapshot(val).map(entry =>
          deletedCandidateIds.has(entry.cand_id) ? { ...entry, active: false } : entry
        );
        cachedCandidateIndexMap = normalized;
        saveLocalStorage('kyc_election_candidate_index_map', normalized);
      } else if (!localStorage.getItem('kyc_election_candidate_index_map')) {
        const initialMap = buildDefaultCandidateIndexMap(cachedCandidates);
        cachedCandidateIndexMap = initialMap;
        saveLocalStorage('kyc_election_candidate_index_map', initialMap);
        set(ref(rtdb, 'candidate_index_map'), initialMap).catch(() => {});
      }
    });

    onValue(ref(rtdb, 'voters'), (snapshot) => {
      const val = snapshot.val();
      if (val) {
        const { postal, inPerson, migrated } = normalizeVotersTree(val);
        cachedPostalVoters = postal;
        cachedInPersonVotes = inPerson;
        saveLocalStorage('kyc_election_postal_voters', postal);
        saveLocalStorage('kyc_election_in_person_votes', inPerson);
        saveLocalStorage('kyc_election_voters', postal);
        if (migrated) {
          set(ref(rtdb, 'voters'), { postal, 'in-person': inPerson }).catch(() => {});
        }
      } else if (!localStorage.getItem('kyc_election_postal_voters') && deletedVoterIds.size === 0) {
        set(ref(rtdb, 'voters'), {
          postal: DEFAULT_POSTAL_VOTERS,
          'in-person': DEFAULT_IN_PERSON_VOTES,
        }).catch(() => {});
      }
    });

    onValue(ref(rtdb, 'meta'), (snapshot) => {
      const val = snapshot.val();
      if (val) {
        const { meta: cleanMeta, migrated } = normalizeMetaRecord(val);
        cachedMeta = cleanMeta;
        saveLocalStorage('kyc_election_meta', cleanMeta);
        if (migrated) {
          set(ref(rtdb, 'meta'), cleanMeta).catch(() => {});
        }
      } else if (!localStorage.getItem('kyc_election_meta')) {
        set(ref(rtdb, 'meta'), DEFAULT_META).catch(() => {});
      }
    });

    onValue(ref(rtdb, 'live_tallies'), (snapshot) => {
      const val = snapshot.val();
      if (val) {
        cachedLiveTallies = val;
        saveLocalStorage('kyc_election_live_tallies', val);
      } else if (!localStorage.getItem('kyc_election_live_tallies')) {
        set(ref(rtdb, 'live_tallies'), DEFAULT_LIVE_TALLIES).catch(() => {});
      }
    });

    onValue(ref(rtdb, 'published_tallies'), (snapshot) => {
      const val = snapshot.val();
      if (val) {
        cachedPublishedTallies = val;
        saveLocalStorage('kyc_election_published_tallies', val);
      } else if (!localStorage.getItem('kyc_election_published_tallies')) {
        set(ref(rtdb, 'published_tallies'), DEFAULT_PUBLISHED_TALLIES).catch(() => {});
      }
    });

    onValue(ref(rtdb, 'evm_pending_tallies'), (snapshot) => {
      const val = snapshot.val();
      if (val && typeof val === 'object') {
        cachedEvmPendingTallies = val;
        saveLocalStorage('kyc_election_evm_pending_tallies', val);
      } else {
        cachedEvmPendingTallies = {};
        saveLocalStorage('kyc_election_evm_pending_tallies', {});
      }
    });

    onValue(ref(rtdb, 'paper_tallies'), (snapshot) => {
      const val = snapshot.val();
      if (val && typeof val === 'object') {
        cachedPaperTallies = val;
        saveLocalStorage('kyc_election_paper_tallies', val);
      } else {
        cachedPaperTallies = {};
        saveLocalStorage('kyc_election_paper_tallies', {});
      }
    });

    onValue(ref(rtdb, 'booth_session'), (snapshot) => {
      const val = snapshot.val();
      if (val) {
        cachedBoothSession = val;
        saveLocalStorage('kyc_election_booth_session', val);
      } else if (!localStorage.getItem('kyc_election_booth_session')) {
        set(ref(rtdb, 'booth_session'), DEFAULT_BOOTH_SESSION).catch(() => {});
      }
    });
  } catch (e) {
    console.warn('RTDB sync initialization error:', e);
  }
}

initRTDBSync();

export async function syncLocalDataToRTDB(): Promise<{ success: boolean; error?: string; details?: string }> {
  try {
    await set(ref(rtdb, '_test_ping'), { time: new Date().toISOString() });

    await set(ref(rtdb, 'seats'), cachedSeats);
    await set(ref(rtdb, 'candidates'), cachedCandidates);
    await set(ref(rtdb, 'candidate_index_map'), cachedCandidateIndexMap);
    await set(ref(rtdb, 'voters'), {
      postal: cachedPostalVoters,
      'in-person': cachedInPersonVotes,
    });
    await set(ref(rtdb, 'meta'), cachedMeta);
    await set(ref(rtdb, 'live_tallies'), cachedLiveTallies);
    await set(ref(rtdb, 'published_tallies'), cachedPublishedTallies);
    await set(ref(rtdb, 'evm_pending_tallies'), cachedEvmPendingTallies);
    await set(ref(rtdb, 'paper_tallies'), cachedPaperTallies);
    await set(ref(rtdb, 'booth_session'), cachedBoothSession);

    return { success: true };
  } catch (e: any) {
    console.error('RTDB sync failed:', e);
    return {
      success: false,
      error: e.message || 'Network or Database permission error',
      details: `Target URL: ${databaseURL}. Please check if Realtime Database is enabled in your Firebase console and rules permit read/write.`,
    };
  }
}

// Getters
export function getSeats(): Record<string, Seat> {
  return cachedSeats;
}

export function saveSeats(seats: Record<string, Seat>): void {
  cachedSeats = seats;
  saveLocalStorage('kyc_election_seats', seats);
  set(ref(rtdb, 'seats'), seats).catch(e => console.error(e));
}

export function getCandidates(): Record<string, Candidate> {
  return cachedCandidates;
}

export function saveCandidates(candidates: Record<string, Candidate>): void {
  cachedCandidates = candidates;
  saveLocalStorage('kyc_election_candidates', candidates);
  set(ref(rtdb, 'candidates'), candidates).catch(e => console.error(e));
}

export function getPostalVoters(): Record<string, Voter> {
  return cachedPostalVoters;
}

export function getInPersonVotes(): Record<string, InPersonVote> {
  return cachedInPersonVotes;
}

/** Backwards-compatible getter returning registered postal voters. */
export function getVoters(): Record<string, Voter> {
  return cachedPostalVoters;
}

export function savePostalVoters(voters: Record<string, Voter>): void {
  cachedPostalVoters = voters;
  saveLocalStorage('kyc_election_postal_voters', voters);
  saveLocalStorage('kyc_election_voters', voters);
  set(ref(rtdb, 'voters/postal'), voters).catch(e => console.error(e));
}

export function saveVoters(voters: Record<string, Voter>): void {
  savePostalVoters(voters);
}

export function getElectionMeta(): ElectionMeta {
  return cachedMeta;
}

export function saveElectionMeta(meta: ElectionMeta): void {
  const { meta: cleanMeta } = normalizeMetaRecord(meta);
  cachedMeta = cleanMeta;
  saveLocalStorage('kyc_election_meta', cleanMeta);
  set(ref(rtdb, 'meta'), cleanMeta).catch(e => console.error(e));
}

export function updateTotalVoters(totalVoters: number): void {
  const current = getElectionMeta();
  const safeCount = Math.max(0, Math.floor(Number.isFinite(totalVoters) ? totalVoters : 0));
  saveElectionMeta({
    ...current,
    total_voters: safeCount,
  });
}

export function updateInPersonVotesCast(inPersonCast: number): void {
  const current = getElectionMeta();
  const safeCount = Math.max(0, Math.floor(Number.isFinite(inPersonCast) ? inPersonCast : 0));
  saveElectionMeta({
    ...current,
    in_person_votes_cast: safeCount,
  });
}

/**
 * Decodes every cast postal ballot bitstring via `candidate_index_map` to compute
 * each candidate's exact postal vote count.
 */
export function computePostalVotesByCandidate(
  postalVoters: Record<string, Voter>,
  indexMap: CandidateIndexEntry[]
): Record<string, number> {
  const counts: Record<string, number> = {};
  if (!indexMap || indexMap.length === 0) return counts;

  const slotToCandId = new Map<number, string>();
  indexMap.forEach((entry) => {
    if (entry && entry.active && entry.cand_id) {
      slotToCandId.set(entry.index, entry.cand_id);
    }
  });

  Object.values(postalVoters || {}).forEach((voter) => {
    if (!voter || !voter.has_voted || !voter.casted_vote) return;
    const bits = voter.casted_vote.split(',');
    bits.forEach((bit, idx) => {
      if (bit.trim() === '1') {
        const candId = slotToCandId.get(idx);
        if (candId) {
          counts[candId] = (counts[candId] || 0) + 1;
        }
      }
    });
  });

  return counts;
}

export function updateAdminSecurity(pin: string, sQuestion?: string): void {
  const current = getElectionMeta();
  saveElectionMeta({
    ...current,
    pin: pin.trim(),
    ...(typeof sQuestion === 'string' ? { s_question: sQuestion.trim() } : {}),
  });
}

export function getLiveTallies(): Record<string, number> {
  return cachedLiveTallies;
}

export function getPublishedTallies(): Record<string, number> {
  return cachedPublishedTallies;
}

export function getEvmPendingTallies(): Record<string, number> {
  return cachedEvmPendingTallies;
}

export function getPaperTallies(): Record<string, number> {
  return cachedPaperTallies;
}

/**
 * Commits exact manual paper-ballot vote counts for one or more candidates in a single batch.
 * Applies ONLY the delta (newPaper - previousPaper) to both `live_tallies` and `published_tallies`
 * so postal votes (and any test EVM votes) stay untouched while live bars update immediately.
 */
export function submitPaperTallyBatch(
  updates: Record<string, number>
): { success: boolean; updatedCount: number; netDelta: number } {
  const entries = Object.entries(updates);
  if (entries.length === 0) {
    return { success: true, updatedCount: 0, netDelta: 0 };
  }

  const paper = { ...getPaperTallies() };
  const live = { ...getLiveTallies() };
  const published = { ...getPublishedTallies() };

  let updatedCount = 0;
  let netDelta = 0;

  entries.forEach(([candId, rawVal]) => {
    const nextCount = Math.max(0, Math.floor(Number.isFinite(rawVal) ? rawVal : 0));
    const prevCount = Math.max(0, Math.floor(Number(paper[candId] || 0)));
    const delta = nextCount - prevCount;

    if (delta !== 0 || paper[candId] === undefined) {
      paper[candId] = nextCount;
      if (delta !== 0) {
        live[candId] = Math.max(0, (Number(live[candId]) || 0) + delta);
        published[candId] = Math.max(0, (Number(published[candId]) || 0) + delta);
        netDelta += delta;
      }
      updatedCount += 1;
    }
  });

  if (updatedCount === 0) {
    return { success: true, updatedCount: 0, netDelta: 0 };
  }

  cachedPaperTallies = paper;
  cachedLiveTallies = live;
  cachedPublishedTallies = published;

  saveLocalStorage('kyc_election_paper_tallies', paper);
  saveLocalStorage('kyc_election_live_tallies', live);
  saveLocalStorage('kyc_election_published_tallies', published);

  set(ref(rtdb, 'paper_tallies'), paper).catch(e => console.error(e));
  set(ref(rtdb, 'live_tallies'), live).catch(e => console.error(e));
  set(ref(rtdb, 'published_tallies'), published).catch(e => console.error(e));

  return { success: true, updatedCount, netDelta };
}

export function getBoothSession(): BoothSession {
  return cachedBoothSession;
}

export function saveBoothSession(session: BoothSession): void {
  cachedBoothSession = session;
  saveLocalStorage('kyc_election_booth_session', session);
  set(ref(rtdb, 'booth_session'), session).catch(e => console.error(e));
}

export function getCandidateIndexMap(): CandidateIndexEntry[] {
  return cachedCandidateIndexMap;
}

// CRUD for Seats
export function addSeat(seat: Seat): void {
  deletedSeatIds.delete(seat.id);
  const seats = { ...getSeats(), [seat.id]: seat };
  saveSeats(seats);
}

export function updateSeat(seat: Seat): void {
  const seats = { ...getSeats() };
  if (seats[seat.id]) {
    seats[seat.id] = seat;
    saveSeats(seats);
  }
}

export function deleteSeat(seatId: string): void {
  deletedSeatIds.add(seatId);
  const seats = { ...getSeats() };
  delete seats[seatId];
  cachedSeats = seats;
  saveLocalStorage('kyc_election_seats', seats);
  set(ref(rtdb, `seats/${seatId}`), null).catch(() => {});
  remove(ref(rtdb, `seats/${seatId}`)).catch(() => {});
  window.dispatchEvent(new Event('storage_updated'));
}

// CRUD for Candidates
export function addCandidate(candidate: Candidate): void {
  deletedCandidateIds.delete(candidate.id);
  const candidates = { ...getCandidates(), [candidate.id]: candidate };
  saveCandidates(candidates);
  ensureCandidateIndexMapSync(candidates, true);
}

export function updateCandidate(candidate: Candidate): void {
  const candidates = { ...getCandidates() };
  if (candidates[candidate.id]) {
    candidates[candidate.id] = candidate;
    saveCandidates(candidates);
    ensureCandidateIndexMapSync(candidates, true);
  }
}

export function deleteCandidate(candId: string): void {
  deletedCandidateIds.add(candId);
  const candidates = { ...getCandidates() };
  delete candidates[candId];
  cachedCandidates = candidates;
  saveLocalStorage('kyc_election_candidates', candidates);

  const updatedMap = cachedCandidateIndexMap.map(entry =>
    entry.cand_id === candId ? { ...entry, active: false } : entry
  );
  cachedCandidateIndexMap = updatedMap;
  saveLocalStorage('kyc_election_candidate_index_map', updatedMap);

  set(ref(rtdb, `candidates/${candId}`), null).catch(() => {});
  remove(ref(rtdb, `candidates/${candId}`)).catch(() => {});
  set(ref(rtdb, 'candidate_index_map'), updatedMap).catch(() => {});
  window.dispatchEvent(new Event('storage_updated'));
}

// CRUD for Registered Postal Voters (`voters/postal/{id}`)
export function addVoterRecord(voter: Voter): void {
  deletedVoterIds.delete(voter.id);
  const { voter: cleanVoter } = normalizeVoterRecord({ ...voter, is_postal: true });
  const voters = { ...getPostalVoters(), [cleanVoter.id]: cleanVoter };
  savePostalVoters(voters);
}

export function updateVoterRecord(voter: Voter): void {
  const voters = { ...getPostalVoters() };
  if (voters[voter.id]) {
    const { voter: cleanVoter } = normalizeVoterRecord({ ...voter, is_postal: true });
    voters[cleanVoter.id] = cleanVoter;
    savePostalVoters(voters);
  }
}

export function deleteVoterRecord(voterId: string): void {
  deletedVoterIds.add(voterId);
  const voters = { ...getPostalVoters() };
  const voter = voters[voterId];

  if (voter && voter.has_voted && voter.casted_vote) {
    // Postal votes are always published immediately in real time,
    // so revoking/deleting decrements both live_tallies and published_tallies
    // without touching evm_pending_tallies.
    const live = { ...getLiveTallies() };
    const published = { ...getPublishedTallies() };
    const meta = { ...getElectionMeta() };
    const indexMap = ensureCandidateIndexMapSync(getCandidates(), false);

    voter.casted_vote.split(',').map(s => s.trim()).forEach((bit, idx) => {
      if (bit === '1') {
        const slot = indexMap.find(entry => entry.index === idx);
        if (slot && slot.active && slot.cand_id) {
          const candId = slot.cand_id;
          if (live[candId] && live[candId] > 0) live[candId] -= 1;
          if (published[candId] && published[candId] > 0) published[candId] -= 1;
          if (published[candId] > (live[candId] || 0)) published[candId] = live[candId] || 0;
        }
      }
    });

    meta.total_postal_ballots_cast = Math.max(0, meta.total_postal_ballots_cast - 1);
    meta.total_ballots_cast = Math.max(0, meta.total_ballots_cast - 1);

    cachedLiveTallies = live;
    cachedPublishedTallies = published;
    cachedMeta = meta;

    saveLocalStorage('kyc_election_live_tallies', live);
    saveLocalStorage('kyc_election_published_tallies', published);
    saveLocalStorage('kyc_election_meta', meta);

    set(ref(rtdb, 'live_tallies'), live).catch(() => {});
    set(ref(rtdb, 'published_tallies'), published).catch(() => {});
    set(ref(rtdb, 'meta'), meta).catch(() => {});
  }

  delete voters[voterId];
  cachedPostalVoters = voters;
  saveLocalStorage('kyc_election_postal_voters', voters);
  saveLocalStorage('kyc_election_voters', voters);
  set(ref(rtdb, `voters/postal/${voterId}`), null).catch(() => {});
  remove(ref(rtdb, `voters/postal/${voterId}`)).catch(() => {});
  window.dispatchEvent(new Event('storage_updated'));
}

export function revokeVoterVote(voterId: string): { success: boolean; error?: string } {
  const voters = { ...getPostalVoters() };
  const voter = voters[voterId];
  if (!voter) {
    return { success: false, error: 'Postal voter not found.' };
  }
  if (!voter.has_voted) {
    return { success: false, error: 'Voter has not cast a ballot yet.' };
  }

  if (voter.casted_vote) {
    const live = { ...getLiveTallies() };
    const published = { ...getPublishedTallies() };
    const meta = { ...getElectionMeta() };
    const indexMap = ensureCandidateIndexMapSync(getCandidates(), false);

    // Postal votes are strictly real-time published, never held in evm_pending_tallies.
    voter.casted_vote.split(',').map(s => s.trim()).forEach((bit, idx) => {
      if (bit === '1') {
        const slot = indexMap.find(entry => entry.index === idx);
        if (slot && slot.active && slot.cand_id) {
          const candId = slot.cand_id;
          if (live[candId] && live[candId] > 0) live[candId] -= 1;
          if (published[candId] && published[candId] > 0) published[candId] -= 1;
          if (published[candId] > (live[candId] || 0)) published[candId] = live[candId] || 0;
        }
      }
    });

    meta.total_postal_ballots_cast = Math.max(0, meta.total_postal_ballots_cast - 1);
    meta.total_ballots_cast = Math.max(0, meta.total_ballots_cast - 1);

    cachedLiveTallies = live;
    cachedPublishedTallies = published;
    cachedMeta = meta;

    saveLocalStorage('kyc_election_live_tallies', live);
    saveLocalStorage('kyc_election_published_tallies', published);
    saveLocalStorage('kyc_election_meta', meta);

    set(ref(rtdb, 'live_tallies'), live).catch(() => {});
    set(ref(rtdb, 'published_tallies'), published).catch(() => {});
    set(ref(rtdb, 'meta'), meta).catch(() => {});
  }

  const { channel: _c, voted_at: _vt, casted_vote: _cv, ...base } = voter;
  const updatedVoter: Voter = {
    ...base,
    has_voted: false,
  };

  voters[voterId] = updatedVoter;
  cachedPostalVoters = voters;
  saveLocalStorage('kyc_election_postal_voters', voters);
  saveLocalStorage('kyc_election_voters', voters);
  set(ref(rtdb, `voters/postal/${voterId}`), updatedVoter).catch(() => {});
  window.dispatchEvent(new Event('storage_updated'));

  return { success: true };
}

/**
 * Revokes an In-Person EVM ballot identified by its sequential handwritten `voter_number`.
 * Does NOT decrement `next_evm_voter_number` so physical paper sheets never shift out of sync.
 */
export function revokeInPersonVote(voterNumber: number): { success: boolean; error?: string } {
  const key = String(Math.floor(voterNumber));
  const inPerson = { ...getInPersonVotes() };
  const record = inPerson[key];
  if (!record) {
    return { success: false, error: `In-person EVM voter #${key} not found.` };
  }

  const live = { ...getLiveTallies() };
  const published = { ...getPublishedTallies() };
  const pending = { ...getEvmPendingTallies() };
  const meta = { ...getElectionMeta() };
  const indexMap = ensureCandidateIndexMapSync(getCandidates(), false);

  const wasPublished = record.voter_number <= meta.last_published_at_evm_vote;

  if (record.casted_vote) {
    record.casted_vote.split(',').map(s => s.trim()).forEach((bit, idx) => {
      if (bit === '1') {
        const slot = indexMap.find(entry => entry.index === idx);
        if (slot && slot.active && slot.cand_id) {
          const candId = slot.cand_id;
          if (live[candId] && live[candId] > 0) live[candId] -= 1;
          if (wasPublished) {
            if (published[candId] && published[candId] > 0) published[candId] -= 1;
          } else {
            if (pending[candId] && pending[candId] > 0) pending[candId] -= 1;
            if (pending[candId] === 0) delete pending[candId];
          }
          if (published[candId] > (live[candId] || 0)) published[candId] = live[candId] || 0;
        }
      }
    });
  }

  meta.total_evm_ballots_cast = Math.max(0, meta.total_evm_ballots_cast - 1);
  meta.total_ballots_cast = Math.max(0, meta.total_ballots_cast - 1);
  if (!wasPublished) {
    meta.evm_pending_count = Math.max(0, meta.evm_pending_count - 1);
  }

  deletedInPersonNumbers.add(record.voter_number);
  delete inPerson[key];

  cachedInPersonVotes = inPerson;
  cachedLiveTallies = live;
  cachedPublishedTallies = published;
  cachedEvmPendingTallies = pending;
  cachedMeta = meta;

  saveLocalStorage('kyc_election_in_person_votes', inPerson);
  saveLocalStorage('kyc_election_live_tallies', live);
  saveLocalStorage('kyc_election_published_tallies', published);
  saveLocalStorage('kyc_election_evm_pending_tallies', pending);
  saveLocalStorage('kyc_election_meta', meta);

  set(ref(rtdb, `voters/in-person/${key}`), null).catch(() => {});
  remove(ref(rtdb, `voters/in-person/${key}`)).catch(() => {});
  set(ref(rtdb, 'live_tallies'), live).catch(() => {});
  set(ref(rtdb, 'published_tallies'), published).catch(() => {});
  set(ref(rtdb, 'evm_pending_tallies'), pending).catch(() => {});
  set(ref(rtdb, 'meta'), meta).catch(() => {});

  window.dispatchEvent(new Event('storage_updated'));
  return { success: true };
}

export async function resetElectionSystem(): Promise<void> {
  deletedSeatIds.clear();
  deletedCandidateIds.clear();
  deletedVoterIds.clear();
  deletedInPersonNumbers.clear();

  const currentMeta = getElectionMeta();
  const meta: ElectionMeta = {
    ...currentMeta,
    total_ballots_cast: 0,
    total_evm_ballots_cast: 0,
    total_postal_ballots_cast: 0,
    next_evm_voter_number: 1,
    last_published_at_vote: 0,
    last_published_at_evm_vote: 0,
    evm_pending_count: 0,
  };
  cachedMeta = meta;

  const live: Record<string, number> = {};
  const published: Record<string, number> = {};
  const candidates = getCandidates();
  Object.keys(candidates).forEach(candId => {
    live[candId] = 0;
    published[candId] = 0;
  });
  cachedLiveTallies = live;
  cachedPublishedTallies = published;
  cachedEvmPendingTallies = {};
  cachedPaperTallies = {};

  const cleanIndexMap = buildDefaultCandidateIndexMap(candidates);
  cachedCandidateIndexMap = cleanIndexMap;

  const currentPostal = getPostalVoters();
  const cleanPostal: Record<string, Voter> = {};
  Object.keys(currentPostal).forEach(vId => {
    const { channel: _c, voted_at: _vt, casted_vote: _cv, ...base } = currentPostal[vId];
    cleanPostal[vId] = {
      ...base,
      has_voted: false,
    };
  });
  cachedPostalVoters = cleanPostal;
  cachedInPersonVotes = {};

  const booth: BoothSession = {
    unlocked: false,
    active_voter_id: null,
    current_seat_index: 0,
  };
  cachedBoothSession = booth;

  saveLocalStorage('kyc_election_meta', meta);
  saveLocalStorage('kyc_election_live_tallies', live);
  saveLocalStorage('kyc_election_published_tallies', published);
  saveLocalStorage('kyc_election_evm_pending_tallies', {});
  saveLocalStorage('kyc_election_paper_tallies', {});
  saveLocalStorage('kyc_election_candidate_index_map', cleanIndexMap);
  saveLocalStorage('kyc_election_postal_voters', cleanPostal);
  saveLocalStorage('kyc_election_in_person_votes', {});
  saveLocalStorage('kyc_election_voters', cleanPostal);
  saveLocalStorage('kyc_election_booth_session', booth);

  window.dispatchEvent(new Event('storage_updated'));

  await Promise.all([
    set(ref(rtdb, 'meta'), meta).catch(() => {}),
    set(ref(rtdb, 'live_tallies'), live).catch(() => {}),
    set(ref(rtdb, 'published_tallies'), published).catch(() => {}),
    set(ref(rtdb, 'evm_pending_tallies'), {}).catch(() => {}),
    set(ref(rtdb, 'paper_tallies'), {}).catch(() => {}),
    set(ref(rtdb, 'candidate_index_map'), cleanIndexMap).catch(() => {}),
    set(ref(rtdb, 'voters'), { postal: cleanPostal, 'in-person': {} }).catch(() => {}),
    set(ref(rtdb, 'booth_session'), booth).catch(() => {}),
  ]);
}

export function generateVoterCredentials(): { id: string; pin: string } {
  const existingIds = Object.keys(getPostalVoters());
  let maxNum = 100;
  existingIds.forEach(rawId => {
    const match = rawId.trim().match(/^KYCEC(\d+)$/i);
    if (match && match[1]) {
      const parsed = parseInt(match[1], 10);
      if (Number.isFinite(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    }
  });
  const id = `KYCEC${maxNum + 1}`;
  const pin = Math.floor(100000 + Math.random() * 900000).toString();
  return { id, pin };
}

function buildVoteBitstring(selectedCandidateIds: string[], indexMap: CandidateIndexEntry[]): string {
  const maxIdx = indexMap.reduce((max, e) => Math.max(max, e.index), -1);
  const voteArray = Array.from({ length: Math.max(0, maxIdx + 1) }, () => '0');

  selectedCandidateIds.forEach(candId => {
    const slot = indexMap.find(entry => entry.cand_id === candId && entry.active);
    if (slot) {
      voteArray[slot.index] = '1';
    }
  });

  return voteArray.join(',');
}

/**
 * Forces pending EVM votes to merge into `published_tallies` (e.g., Admin Force Publish or Election Close).
 */
export function flushLiveToPublished(metaOverride?: ElectionMeta): void {
  const meta = metaOverride || { ...getElectionMeta() };
  const live = { ...getLiveTallies() };
  const inPersonMax = Object.values(getInPersonVotes()).reduce(
    (max, entry) => Math.max(max, entry.voter_number),
    meta.last_published_at_evm_vote
  );

  cachedPublishedTallies = { ...live };
  cachedEvmPendingTallies = {};

  meta.last_published_at_vote = meta.total_ballots_cast;
  meta.last_published_at_evm_vote = inPersonMax;
  meta.evm_pending_count = 0;

  saveLocalStorage('kyc_election_published_tallies', cachedPublishedTallies);
  saveLocalStorage('kyc_election_evm_pending_tallies', {});
  set(ref(rtdb, 'published_tallies'), cachedPublishedTallies).catch(e => console.error(e));
  set(ref(rtdb, 'evm_pending_tallies'), {}).catch(e => console.error(e));

  saveElectionMeta(meta);
}

export function forcePublish(): void {
  flushLiveToPublished();
}

/**
 * Postal Ballot Cast:
 * - Writes to `voters/postal/{voterId}`.
 * - Updates `live_tallies` AND `published_tallies` in real time.
 * - STRICTLY ISOLATED: does NOT flush or alter `evm_pending_tallies` or `evm_pending_count`!
 */
export function castPostalBallot(
  voterId: string,
  selections: Record<string, string>
): { success: boolean; error?: string; confirmationHash?: string } {
  const voters = { ...getPostalVoters() };
  const voter = voters[voterId];
  const meta = { ...getElectionMeta() };

  if (meta.status !== 'OPEN') {
    return { success: false, error: 'Election is closed.' };
  }
  if (!voter) {
    return { success: false, error: 'Invalid Voting ID.' };
  }
  if (voter.has_voted) {
    return { success: false, error: 'Voter has already cast their ballot.' };
  }

  const selectedCandidateIds = Object.values(selections);
  if (selectedCandidateIds.length === 0) {
    return { success: false, error: 'Please select candidates.' };
  }

  const indexMap = ensureCandidateIndexMapSync(getCandidates(), true);
  const castedVoteString = buildVoteBitstring(selectedCandidateIds, indexMap);
  const live = { ...getLiveTallies() };
  const published = { ...getPublishedTallies() };

  selectedCandidateIds.forEach(candId => {
    live[candId] = (live[candId] || 0) + 1;
    published[candId] = (published[candId] || 0) + 1;
    set(ref(rtdb, `live_tallies/${candId}`), live[candId]).catch(e => console.error(e));
    set(ref(rtdb, `published_tallies/${candId}`), published[candId]).catch(e => console.error(e));
  });

  voters[voterId] = {
    ...voter,
    has_voted: true,
    channel: 'POSTAL',
    voted_at: new Date().toISOString(),
    casted_vote: castedVoteString,
  };

  meta.total_postal_ballots_cast += 1;
  meta.total_ballots_cast += 1;

  cachedLiveTallies = live;
  cachedPublishedTallies = published;
  saveLocalStorage('kyc_election_live_tallies', live);
  saveLocalStorage('kyc_election_published_tallies', published);
  savePostalVoters(voters);
  saveElectionMeta(meta);

  const hash = 'KYC-PB-' + Math.random().toString(36).substring(2, 9).toUpperCase();
  return { success: true, confirmationHash: hash };
}

/**
 * Unlocks the Admin EVM Simulator for the next sequential voter number (`#N`).
 */
export function authorizeNextEvmVoter(): { success: boolean; voterNumber?: number; error?: string } {
  const meta = getElectionMeta();
  if (meta.status !== 'OPEN') {
    return { success: false, error: 'Election is closed.' };
  }
  const nextNum = Math.max(1, meta.next_evm_voter_number);
  saveBoothSession({
    unlocked: true,
    active_voter_id: String(nextNum),
    current_seat_index: 0,
  });
  return { success: true, voterNumber: nextNum };
}

/**
 * Casts an In-Person EVM ballot (Admin Test Simulator matching ESP-8266 schema):
 * - Writes strictly `{ voter_number, casted_vote }` under `voters/in-person/{voter_number}`.
 * - Holds candidate counts inside `evm_pending_tallies` until 3 EVM votes are cast.
 * - On the 3rd EVM vote, merges ONLY `evm_pending_tallies` into `published_tallies` and resets pending count.
 */
export function castBoothVote(
  selections: Record<string, string>
): { success: boolean; voterNumber?: number; revealedBatch?: boolean; error?: string } {
  const session = getBoothSession();
  const meta = { ...getElectionMeta() };
  if (meta.status !== 'OPEN') {
    return { success: false, error: 'Election is closed.' };
  }
  if (!session.unlocked) {
    return { success: false, error: 'No active booth session.' };
  }

  const selectedCandidateIds = Object.values(selections);
  if (selectedCandidateIds.length === 0) {
    return { success: false, error: 'Please select candidates.' };
  }

  const voterNumber = Math.max(1, meta.next_evm_voter_number);
  const indexMap = ensureCandidateIndexMapSync(getCandidates(), true);
  const castedVoteString = buildVoteBitstring(selectedCandidateIds, indexMap);

  const voteRecord: InPersonVote = {
    voter_number: voterNumber,
    casted_vote: castedVoteString,
  };

  deletedInPersonNumbers.delete(voterNumber);
  const inPerson = { ...getInPersonVotes(), [String(voterNumber)]: voteRecord };
  cachedInPersonVotes = inPerson;
  saveLocalStorage('kyc_election_in_person_votes', inPerson);
  set(ref(rtdb, `voters/in-person/${voterNumber}`), voteRecord).catch(e => console.error(e));

  const live = { ...getLiveTallies() };
  const pending = { ...getEvmPendingTallies() };

  selectedCandidateIds.forEach(candId => {
    live[candId] = (live[candId] || 0) + 1;
    pending[candId] = (pending[candId] || 0) + 1;
  });

  meta.next_evm_voter_number = voterNumber + 1;
  meta.total_evm_ballots_cast += 1;
  meta.total_ballots_cast += 1;
  meta.evm_pending_count = (meta.evm_pending_count || 0) + 1;

  let revealedBatch = false;
  if (meta.evm_pending_count >= 3) {
    // Merge ONLY the 3 held EVM votes into published_tallies
    const published = { ...getPublishedTallies() };
    Object.entries(pending).forEach(([candId, count]) => {
      if (count > 0) {
        published[candId] = (published[candId] || 0) + count;
      }
    });

    cachedPublishedTallies = published;
    cachedEvmPendingTallies = {};
    meta.evm_pending_count = 0;
    meta.last_published_at_evm_vote = voterNumber;
    meta.last_published_at_vote = meta.total_ballots_cast;

    saveLocalStorage('kyc_election_published_tallies', published);
    saveLocalStorage('kyc_election_evm_pending_tallies', {});
    set(ref(rtdb, 'published_tallies'), published).catch(e => console.error(e));
    set(ref(rtdb, 'evm_pending_tallies'), {}).catch(e => console.error(e));
    revealedBatch = true;
  } else {
    cachedEvmPendingTallies = pending;
    saveLocalStorage('kyc_election_evm_pending_tallies', pending);
    set(ref(rtdb, 'evm_pending_tallies'), pending).catch(e => console.error(e));
  }

  cachedLiveTallies = live;
  saveLocalStorage('kyc_election_live_tallies', live);
  set(ref(rtdb, 'live_tallies'), live).catch(e => console.error(e));

  saveElectionMeta(meta);

  saveBoothSession({
    unlocked: false,
    active_voter_id: null,
    current_seat_index: 0,
  });

  return { success: true, voterNumber, revealedBatch };
}

export function toggleElectionStatus(newStatus: 'OPEN' | 'CLOSED'): void {
  const meta = { ...getElectionMeta() };
  meta.status = newStatus;
  if (newStatus === 'CLOSED') {
    flushLiveToPublished(meta);
  } else {
    saveElectionMeta(meta);
  }
}

export function getFirebaseConfig() {
  return loadStorage('kyc_firebase_config', {
    ...firebaseConfig,
    databaseURL: databaseURL,
    configured: true,
  });
}

export function saveFirebaseConfig(config: any) {
  saveLocalStorage('kyc_firebase_config', { ...config, configured: true });
  window.location.reload();
}
