/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getDatabase, ref, set, onValue, remove, update, runTransaction, get } from 'firebase/database';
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

// Tracks which RTDB nodes have actually returned at least one snapshot from the server
// so unhydrated local defaults NEVER overwrite live server data.
const hydratedNodes = new Set<string>();

/**
 * Atomic numeric increment/decrement on a single RTDB leaf path using runTransaction.
 * Clamps result to >= 0 so counts never go negative.
 */
async function adjustCounterTx(path: string, delta: number): Promise<number> {
  if (!delta) return 0;
  const result = await runTransaction(ref(rtdb, path), (current) => {
    const base = typeof current === 'number' && Number.isFinite(current) ? current : Number(current) || 0;
    return Math.max(0, Math.floor(base + delta));
  });
  return Number(result.snapshot.val() || 0);
}

function normalizeIndexMapSnapshot(val: any): CandidateIndexEntry[] {
  const list: CandidateIndexEntry[] = Array.isArray(val) ? val.filter(Boolean) : Object.values(val || {});
  return [...list]
    .filter((e) => e && typeof e.index === 'number' && e.cand_id)
    .sort((a, b) => a.index - b.index);
}

/**
 * Keeps `candidate_index_map` strictly append-only and immutable per slot index.
 * - Existing `{ index, cand_id }` assignments are NEVER shifted or reordered.
 * - Writes to RTDB ONLY when `persistToRTDB` is true AND `candidate_index_map` has already hydrated.
 */
function ensureCandidateIndexMapSync(candidatesMap: Record<string, Candidate>, persistToRTDB = false): CandidateIndexEntry[] {
  let changed = false;
  const map: CandidateIndexEntry[] = cachedCandidateIndexMap.map(entry => ({ ...entry }));
  const newEntries: CandidateIndexEntry[] = [];
  let maxIdx = map.reduce((max, e) => Math.max(max, e.index), -1);

  Object.values(candidatesMap)
    .sort((a, b) => a.button_no - b.button_no)
    .forEach(cand => {
      if (deletedCandidateIds.has(cand.id)) return;
      const existing = map.find(e => e.cand_id === cand.id);
      if (existing) {
        if (existing.cand_number !== cand.button_no || !existing.active) {
          existing.cand_number = cand.button_no;
          existing.active = true;
          changed = true;
        }
      } else {
        maxIdx += 1;
        const added: CandidateIndexEntry = {
          index: maxIdx,
          cand_number: cand.button_no,
          cand_id: cand.id,
          active: true,
        };
        map.push(added);
        newEntries.push(added);
        changed = true;
      }
    });

  if (changed) {
    cachedCandidateIndexMap = map;
    saveLocalStorage('kyc_election_candidate_index_map', map);
    if (persistToRTDB && hydratedNodes.has('candidate_index_map')) {
      const updates: Record<string, any> = {};
      map.forEach((entry) => {
        updates[String(entry.index)] = entry;
      });
      // Update only targeted slots so we never blow away concurrent additions from another admin
      if (newEntries.length > 0 || map.length > 0) {
        update(ref(rtdb, 'candidate_index_map'), updates).catch(e => console.error(e));
      }
    }
  }
  return map;
}

export function initRTDBSync() {
  try {
    onValue(ref(rtdb, 'seats'), (snapshot) => {
      hydratedNodes.add('seats');
      const val = snapshot.val();
      if (val) {
        const filtered: Record<string, Seat> = {};
        Object.values(val as Record<string, Seat>).forEach(s => {
          if (s && s.id && !deletedSeatIds.has(s.id)) filtered[s.id] = s;
        });
        cachedSeats = filtered;
        saveLocalStorage('kyc_election_seats', filtered);
      }
    });

    onValue(ref(rtdb, 'candidates'), (snapshot) => {
      hydratedNodes.add('candidates');
      const val = snapshot.val();
      if (val) {
        const filtered: Record<string, Candidate> = {};
        Object.values(val as Record<string, Candidate>).forEach(c => {
          if (c && c.id && !deletedCandidateIds.has(c.id)) filtered[c.id] = c;
        });
        cachedCandidates = filtered;
        saveLocalStorage('kyc_election_candidates', filtered);
        if (hydratedNodes.has('candidate_index_map')) {
          ensureCandidateIndexMapSync(filtered, false);
        }
      }
    });

    onValue(ref(rtdb, 'candidate_index_map'), (snapshot) => {
      hydratedNodes.add('candidate_index_map');
      const val = snapshot.val();
      if (val) {
        const normalized = normalizeIndexMapSnapshot(val).map(entry =>
          deletedCandidateIds.has(entry.cand_id) ? { ...entry, active: false } : entry
        );
        cachedCandidateIndexMap = normalized;
        saveLocalStorage('kyc_election_candidate_index_map', normalized);
      }
    });

    onValue(ref(rtdb, 'voters'), (snapshot) => {
      hydratedNodes.add('voters');
      const val = snapshot.val();
      if (val) {
        // Strictly read & normalize in memory — NEVER auto-write back the whole voters tree
        // inside an onValue listener (prevents concurrent client write-back races!).
        const { postal, inPerson } = normalizeVotersTree(val);
        cachedPostalVoters = postal;
        cachedInPersonVotes = inPerson;
        saveLocalStorage('kyc_election_postal_voters', postal);
        saveLocalStorage('kyc_election_in_person_votes', inPerson);
        saveLocalStorage('kyc_election_voters', postal);
      }
    });

    onValue(ref(rtdb, 'meta'), (snapshot) => {
      hydratedNodes.add('meta');
      const val = snapshot.val();
      if (val) {
        // Strictly read & normalize in memory — never push full meta back from a listener.
        const { meta: cleanMeta } = normalizeMetaRecord(val);
        cachedMeta = cleanMeta;
        saveLocalStorage('kyc_election_meta', cleanMeta);
      }
    });

    onValue(ref(rtdb, 'live_tallies'), (snapshot) => {
      hydratedNodes.add('live_tallies');
      const val = snapshot.val();
      if (val && typeof val === 'object') {
        cachedLiveTallies = val;
        saveLocalStorage('kyc_election_live_tallies', val);
      } else {
        cachedLiveTallies = {};
        saveLocalStorage('kyc_election_live_tallies', {});
      }
    });

    onValue(ref(rtdb, 'published_tallies'), (snapshot) => {
      hydratedNodes.add('published_tallies');
      const val = snapshot.val();
      if (val && typeof val === 'object') {
        cachedPublishedTallies = val;
        saveLocalStorage('kyc_election_published_tallies', val);
      } else {
        cachedPublishedTallies = {};
        saveLocalStorage('kyc_election_published_tallies', {});
      }
    });

    onValue(ref(rtdb, 'evm_pending_tallies'), (snapshot) => {
      hydratedNodes.add('evm_pending_tallies');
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
      hydratedNodes.add('paper_tallies');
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
      hydratedNodes.add('booth_session');
      const val = snapshot.val();
      if (val) {
        cachedBoothSession = val;
        saveLocalStorage('kyc_election_booth_session', val);
      }
    });
  } catch (e) {
    console.warn('RTDB sync initialization error:', e);
  }
}

initRTDBSync();

/**
 * Non-destructive RTDB seed sync: ONLY populates nodes that are currently empty on Firebase
 * so a stale browser localStorage cache can NEVER overwrite existing live votes.
 */
export async function syncLocalDataToRTDB(): Promise<{ success: boolean; error?: string; details?: string }> {
  try {
    await set(ref(rtdb, '_test_ping'), { time: new Date().toISOString() });

    const nodeEntries: Array<[string, any]> = [
      ['seats', cachedSeats],
      ['candidates', cachedCandidates],
      ['candidate_index_map', cachedCandidateIndexMap],
      ['voters', { postal: cachedPostalVoters, 'in-person': cachedInPersonVotes }],
      ['meta', cachedMeta],
      ['live_tallies', cachedLiveTallies],
      ['published_tallies', cachedPublishedTallies],
      ['evm_pending_tallies', cachedEvmPendingTallies],
      ['paper_tallies', cachedPaperTallies],
      ['booth_session', cachedBoothSession],
    ];

    const skipped: string[] = [];
    const written: string[] = [];

    for (const [node, payload] of nodeEntries) {
      const snap = await get(ref(rtdb, node));
      if (snap.exists()) {
        skipped.push(node);
      } else {
        await set(ref(rtdb, node), payload);
        written.push(node);
      }
    }

    if (written.length === 0 && skipped.length > 0) {
      return {
        success: true,
        details: 'Connection verified. Existing live Firebase data was preserved (nothing overwritten).',
      };
    }

    return {
      success: true,
      details: `Initialized empty nodes: ${written.join(', ')}. Preserved existing: ${skipped.join(', ') || 'none'}.`,
    };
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
  const safeCount = Math.max(0, Math.floor(Number.isFinite(totalVoters) ? totalVoters : 0));
  cachedMeta = { ...cachedMeta, total_voters: safeCount };
  saveLocalStorage('kyc_election_meta', cachedMeta);
  update(ref(rtdb, 'meta'), { total_voters: safeCount }).catch(e => console.error(e));
}

export function updateInPersonVotesCast(inPersonCast: number): void {
  const safeCount = Math.max(0, Math.floor(Number.isFinite(inPersonCast) ? inPersonCast : 0));
  cachedMeta = { ...cachedMeta, in_person_votes_cast: safeCount };
  saveLocalStorage('kyc_election_meta', cachedMeta);
  update(ref(rtdb, 'meta'), { in_person_votes_cast: safeCount }).catch(e => console.error(e));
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
  const patch: Partial<ElectionMeta> = {
    pin: pin.trim(),
    ...(typeof sQuestion === 'string' ? { s_question: sQuestion.trim() } : {}),
  };
  cachedMeta = { ...cachedMeta, ...patch };
  saveLocalStorage('kyc_election_meta', cachedMeta);
  update(ref(rtdb, 'meta'), patch).catch(e => console.error(e));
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
 * Commits exact manual paper-ballot vote counts using ATOMIC per-candidate RTDB transactions.
 * Reads the TRUE server `paper_tallies/{candId}` value inside `runTransaction()` and applies
 * only that exact server-authoritative delta to `live_tallies/{candId}` and `published_tallies/{candId}`.
 * Postal votes and unrelated seats/candidates can NEVER be overwritten.
 */
export async function submitPaperTallyBatch(
  updates: Record<string, number>
): Promise<{ success: boolean; updatedCount: number; netDelta: number; error?: string }> {
  const entries = Object.entries(updates);
  if (entries.length === 0) {
    return { success: true, updatedCount: 0, netDelta: 0 };
  }

  try {
    let updatedCount = 0;
    let netDelta = 0;

    await Promise.all(
      entries.map(async ([candId, rawVal]) => {
        const nextCount = Math.max(0, Math.floor(Number.isFinite(rawVal) ? rawVal : 0));
        let serverPrev = 0;

        // Atomic per-candidate transaction captures the real previous server count
        await runTransaction(ref(rtdb, `paper_tallies/${candId}`), (current) => {
          serverPrev = Math.max(0, Math.floor(Number(current) || 0));
          return nextCount;
        });

        const delta = nextCount - serverPrev;
        cachedPaperTallies = { ...cachedPaperTallies, [candId]: nextCount };

        if (delta !== 0) {
          const [newLive, newPub] = await Promise.all([
            adjustCounterTx(`live_tallies/${candId}`, delta),
            adjustCounterTx(`published_tallies/${candId}`, delta),
          ]);
          cachedLiveTallies = { ...cachedLiveTallies, [candId]: newLive };
          cachedPublishedTallies = { ...cachedPublishedTallies, [candId]: newPub };
          netDelta += delta;
        }
        updatedCount += 1;
      })
    );

    saveLocalStorage('kyc_election_paper_tallies', cachedPaperTallies);
    saveLocalStorage('kyc_election_live_tallies', cachedLiveTallies);
    saveLocalStorage('kyc_election_published_tallies', cachedPublishedTallies);

    return { success: true, updatedCount, netDelta };
  } catch (e: any) {
    console.error('submitPaperTallyBatch error:', e);
    return {
      success: false,
      updatedCount: 0,
      netDelta: 0,
      error: e?.message || 'Failed to save paper tally to Firebase.',
    };
  }
}

export interface TallyDriftItem {
  candId: string;
  name: string;
  seatTitle: string;
  paperVotes: number;
  postalVotes: number;
  expectedTotal: number;
  currentPublished: number;
  drift: number;
}

export interface TallyAuditReport {
  drifts: TallyDriftItem[];
  totalPostalBallotsCast: number;
  metaPostalBallotsCast: number;
  postalVotesByCandidate: Record<string, number>;
  inSync: boolean;
}

/**
 * Compares `published_tallies` against the true authoritative sum:
 * `paper_tallies[candId] + decoded postalVotes[candId]` for every candidate.
 */
export function auditPostalAndPaperTallies(
  candidatesMap: Record<string, Candidate>,
  seatsMap: Record<string, Seat>,
  postalVotersMap: Record<string, Voter>,
  indexMap: CandidateIndexEntry[],
  paperMap: Record<string, number>,
  publishedMap: Record<string, number>,
  metaOverride?: ElectionMeta
): TallyAuditReport {
  const postalVotesByCandidate = computePostalVotesByCandidate(postalVotersMap, indexMap);
  const drifts: TallyDriftItem[] = [];

  Object.values(candidatesMap).forEach((cand) => {
    const paperVotes = Math.max(0, Math.floor(Number(paperMap[cand.id] || 0)));
    const postalVotes = Math.max(0, Math.floor(Number(postalVotesByCandidate[cand.id] || 0)));
    const expectedTotal = paperVotes + postalVotes;
    const currentPublished = Math.max(0, Math.floor(Number(publishedMap[cand.id] || 0)));
    const drift = currentPublished - expectedTotal;
    if (drift !== 0) {
      drifts.push({
        candId: cand.id,
        name: cand.name,
        seatTitle: seatsMap[cand.seat_id]?.title || cand.seat_id,
        paperVotes,
        postalVotes,
        expectedTotal,
        currentPublished,
        drift,
      });
    }
  });

  const totalPostalBallotsCast = Object.values(postalVotersMap || {}).filter(
    (v) => v && v.has_voted
  ).length;
  const metaPostalBallotsCast = (metaOverride || getElectionMeta()).total_postal_ballots_cast;

  return {
    drifts,
    totalPostalBallotsCast,
    metaPostalBallotsCast,
    postalVotesByCandidate,
    inSync: drifts.length === 0 && totalPostalBallotsCast === metaPostalBallotsCast,
  };
}

/**
 * Fetches FRESH snapshots from Firebase RTDB and recalculates `live_tallies`, `published_tallies`,
 * and postal counter metadata STRICTLY from `paper_tallies + decoded voters/postal`.
 * Never alters `paper_tallies`, `voters/postal`, or `candidate_index_map`.
 */
export async function reconcileTotalsFromSources(): Promise<{
  success: boolean;
  repairedCount: number;
  error?: string;
}> {
  try {
    const [candSnap, indexSnap, postalSnap, paperSnap, pubSnap] = await Promise.all([
      get(ref(rtdb, 'candidates')),
      get(ref(rtdb, 'candidate_index_map')),
      get(ref(rtdb, 'voters/postal')),
      get(ref(rtdb, 'paper_tallies')),
      get(ref(rtdb, 'published_tallies')),
    ]);

    const candidatesMap: Record<string, Candidate> = candSnap.val() || {};
    const indexMap = normalizeIndexMapSnapshot(indexSnap.val() || []);
    const postalMap: Record<string, Voter> = postalSnap.val() || {};
    const paperMap: Record<string, number> = paperSnap.val() || {};
    const currentPublished: Record<string, number> = pubSnap.val() || {};

    if (indexMap.length === 0) {
      return {
        success: false,
        repairedCount: 0,
        error: 'candidate_index_map is missing in Firebase; aborted to protect postal ballots.',
      };
    }

    const postalCounts = computePostalVotesByCandidate(postalMap, indexMap);
    const livePatch: Record<string, number> = {};
    const publishedPatch: Record<string, number> = {};
    let repairedCount = 0;

    Object.keys(candidatesMap).forEach((candId) => {
      const paperVotes = Math.max(0, Math.floor(Number(paperMap[candId] || 0)));
      const postalVotes = Math.max(0, Math.floor(Number(postalCounts[candId] || 0)));
      const exactTotal = paperVotes + postalVotes;
      livePatch[candId] = exactTotal;
      publishedPatch[candId] = exactTotal;
      if (Math.max(0, Math.floor(Number(currentPublished[candId] || 0))) !== exactTotal) {
        repairedCount += 1;
      }
    });

    const exactPostalVotersCast = Object.values(postalMap).filter((v) => v && v.has_voted).length;
    const inPersonCast =
      typeof cachedMeta.in_person_votes_cast === 'number'
        ? Math.max(0, cachedMeta.in_person_votes_cast)
        : Object.keys(cachedInPersonVotes).length;

    await Promise.all([
      update(ref(rtdb, 'live_tallies'), livePatch),
      update(ref(rtdb, 'published_tallies'), publishedPatch),
      update(ref(rtdb, 'meta'), {
        total_postal_ballots_cast: exactPostalVotersCast,
        total_ballots_cast: exactPostalVotersCast + inPersonCast,
      }),
    ]);

    cachedLiveTallies = { ...cachedLiveTallies, ...livePatch };
    cachedPublishedTallies = { ...cachedPublishedTallies, ...publishedPatch };
    cachedMeta = {
      ...cachedMeta,
      total_postal_ballots_cast: exactPostalVotersCast,
      total_ballots_cast: exactPostalVotersCast + inPersonCast,
    };

    saveLocalStorage('kyc_election_live_tallies', cachedLiveTallies);
    saveLocalStorage('kyc_election_published_tallies', cachedPublishedTallies);
    saveLocalStorage('kyc_election_meta', cachedMeta);

    return { success: true, repairedCount };
  } catch (e: any) {
    console.error('reconcileTotalsFromSources error:', e);
    return {
      success: false,
      repairedCount: 0,
      error: e?.message || 'Could not reconcile tallies from Firebase.',
    };
  }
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

// CRUD for Registered Postal Voters (`voters/postal/{id}`) — STRICT PER-LEAF writes (never overwrites sibling voters!)
export function addVoterRecord(voter: Voter): void {
  deletedVoterIds.delete(voter.id);
  const { voter: cleanVoter } = normalizeVoterRecord({ ...voter, is_postal: true });
  cachedPostalVoters = { ...getPostalVoters(), [cleanVoter.id]: cleanVoter };
  saveLocalStorage('kyc_election_postal_voters', cachedPostalVoters);
  saveLocalStorage('kyc_election_voters', cachedPostalVoters);
  set(ref(rtdb, `voters/postal/${cleanVoter.id}`), cleanVoter).catch(e => console.error(e));
}

export function updateVoterRecord(voter: Voter): void {
  const existing = getPostalVoters()[voter.id];
  if (!existing) return;
  const { voter: cleanVoter } = normalizeVoterRecord({ ...voter, is_postal: true });
  cachedPostalVoters = { ...getPostalVoters(), [cleanVoter.id]: cleanVoter };
  saveLocalStorage('kyc_election_postal_voters', cachedPostalVoters);
  saveLocalStorage('kyc_election_voters', cachedPostalVoters);
  // Targeted update preserves concurrent `has_voted` / `casted_vote` updates from the voter's own phone!
  const patch: Record<string, any> = {
    name: cleanVoter.name,
    pin: cleanVoter.pin,
    is_postal: true,
    voter_country: cleanVoter.voter_country || null,
    voter_contact: cleanVoter.voter_contact || null,
    pr_url: cleanVoter.pr_url || null,
  };
  update(ref(rtdb, `voters/postal/${cleanVoter.id}`), patch).catch(e => console.error(e));
}

export function deleteVoterRecord(voterId: string): void {
  deletedVoterIds.add(voterId);
  const voters = { ...getPostalVoters() };
  const voter = voters[voterId];

  // Remove only the target voter leaf atomically via transaction so we decrement tallies AT MOST once
  runTransaction(ref(rtdb, `voters/postal/${voterId}`), (current) => {
    if (!current) return current;
    return null;
  })
    .then(async (txRes) => {
      const removed = txRes.snapshot.val();
      // If voter was deleted by this transaction OR local cache had their ballot, decrement atomically
      const source = voter && voter.has_voted && voter.casted_vote ? voter : removed;
      if (source && source.has_voted && source.casted_vote) {
        const indexMap = cachedCandidateIndexMap;
        const candIdsToDec: string[] = [];
        String(source.casted_vote)
          .split(',')
          .map((s) => s.trim())
          .forEach((bit, idx) => {
            if (bit === '1') {
              const slot = indexMap.find((entry) => entry.index === idx);
              if (slot && slot.active && slot.cand_id) {
                candIdsToDec.push(slot.cand_id);
              }
            }
          });
        await Promise.all([
          ...candIdsToDec.map((candId) => adjustCounterTx(`live_tallies/${candId}`, -1)),
          ...candIdsToDec.map((candId) => adjustCounterTx(`published_tallies/${candId}`, -1)),
          adjustCounterTx('meta/total_postal_ballots_cast', -1),
          adjustCounterTx('meta/total_ballots_cast', -1),
        ]);
      }
    })
    .catch((e) => console.error('deleteVoterRecord tx error:', e));

  delete voters[voterId];
  cachedPostalVoters = voters;
  saveLocalStorage('kyc_election_postal_voters', voters);
  saveLocalStorage('kyc_election_voters', voters);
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

  const prevCastString = voter.casted_vote || '';
  const { channel: _c, voted_at: _vt, casted_vote: _cv, ...base } = voter;
  const updatedVoter: Voter = {
    ...base,
    has_voted: false,
  };

  voters[voterId] = updatedVoter;
  cachedPostalVoters = voters;
  saveLocalStorage('kyc_election_postal_voters', voters);
  saveLocalStorage('kyc_election_voters', voters);

  // Atomic check-and-clear guarantees we decrement tallies EXACTLY ONCE even if two admins click Revoke
  runTransaction(ref(rtdb, `voters/postal/${voterId}`), (current) => {
    if (!current || !current.has_voted) return; // abort if already revoked on server
    return updatedVoter;
  })
    .then(async (txRes) => {
      if (!txRes.committed || !prevCastString) return;
      const indexMap = cachedCandidateIndexMap;
      const candIdsToDec: string[] = [];
      prevCastString
        .split(',')
        .map((s) => s.trim())
        .forEach((bit, idx) => {
          if (bit === '1') {
            const slot = indexMap.find((entry) => entry.index === idx);
            if (slot && slot.active && slot.cand_id) {
              candIdsToDec.push(slot.cand_id);
            }
          }
        });
      await Promise.all([
        ...candIdsToDec.map((candId) => adjustCounterTx(`live_tallies/${candId}`, -1)),
        ...candIdsToDec.map((candId) => adjustCounterTx(`published_tallies/${candId}`, -1)),
        adjustCounterTx('meta/total_postal_ballots_cast', -1),
        adjustCounterTx('meta/total_ballots_cast', -1),
      ]);
    })
    .catch((e) => console.error('revokeVoterVote tx error:', e));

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
  const baseMeta = metaOverride || { ...getElectionMeta() };
  const inPersonMax = Object.values(getInPersonVotes()).reduce(
    (max, entry) => Math.max(max, entry.voter_number),
    baseMeta.last_published_at_evm_vote
  );

  // Always fetch fresh server state so a stale local cache can NEVER overwrite published_tallies
  Promise.all([
    get(ref(rtdb, 'evm_pending_tallies')),
    get(ref(rtdb, 'meta/total_ballots_cast')),
  ])
    .then(async ([pendingSnap, totalBallotsSnap]) => {
      const pending: Record<string, number> = pendingSnap.exists() ? pendingSnap.val() || {} : {};
      const entries = Object.entries(pending).filter(([, v]) => Number(v) > 0);
      if (entries.length > 0) {
        await Promise.all(
          entries.map(([candId, count]) =>
            adjustCounterTx(`published_tallies/${candId}`, Math.floor(Number(count) || 0))
          )
        );
      }
      await set(ref(rtdb, 'evm_pending_tallies'), {});
      await update(ref(rtdb, 'meta'), {
        last_published_at_vote: totalBallotsSnap.exists()
          ? Number(totalBallotsSnap.val() || 0)
          : baseMeta.total_ballots_cast,
        last_published_at_evm_vote: inPersonMax,
        evm_pending_count: 0,
      });
      cachedEvmPendingTallies = {};
      saveLocalStorage('kyc_election_evm_pending_tallies', {});
    })
    .catch((e) => console.error('flushLiveToPublished error:', e));
}

export function forcePublish(): void {
  flushLiveToPublished();
}

/**
 * Postal Ballot Cast (ATOMIC & RACE-FREE):
 * - Fetches live `candidate_index_map` directly from Firebase RTDB (never overwrites slot order!).
 * - Runs an atomic `runTransaction` on `voters/postal/{voterId}` ONLY — prevents double voting
 *   AND guarantees two concurrent postal voters can never erase each other's ballots.
 * - Increments ONLY selected candidates' `live_tallies/{candId}` & `published_tallies/{candId}`
 *   plus `meta/total_postal_ballots_cast` & `meta/total_ballots_cast` via atomic `runTransaction`.
 */
export async function castPostalBallot(
  voterId: string,
  selections: Record<string, string>
): Promise<{ success: boolean; error?: string; confirmationHash?: string }> {
  const selectedCandidateIds = Object.values(selections).filter(Boolean);
  if (selectedCandidateIds.length === 0) {
    return { success: false, error: 'Please select candidates.' };
  }

  try {
    // 1. Always verify live election status + live candidate_index_map from RTDB before casting
    const [statusSnap, indexSnap] = await Promise.all([
      get(ref(rtdb, 'meta/status')),
      get(ref(rtdb, 'candidate_index_map')),
    ]);

    const liveStatus = statusSnap.exists() ? statusSnap.val() : getElectionMeta().status;
    if (liveStatus !== 'OPEN') {
      return { success: false, error: 'Election is closed.' };
    }

    const serverIndexMap = indexSnap.exists()
      ? normalizeIndexMapSnapshot(indexSnap.val())
      : getCandidateIndexMap();

    if (serverIndexMap.length === 0) {
      return {
        success: false,
        error: 'Election ballot map is not ready yet. Please refresh and try again.',
      };
    }

    const castedVoteString = buildVoteBitstring(selectedCandidateIds, serverIndexMap);
    const votedAt = new Date().toISOString();

    // 2. Atomically lock & mark ONLY this voter's leaf node (`voters/postal/{voterId}`)
    let rejectionReason = '';
    const txResult = await runTransaction(ref(rtdb, `voters/postal/${voterId}`), (current) => {
      if (!current) {
        rejectionReason = 'Invalid Voting ID.';
        return; // abort
      }
      if (current.has_voted) {
        rejectionReason = 'Voter has already cast their ballot.';
        return; // abort (strictly blocks double voting!)
      }
      return {
        ...current,
        has_voted: true,
        channel: 'POSTAL',
        voted_at: votedAt,
        casted_vote: castedVoteString,
      };
    });

    if (!txResult.committed) {
      return {
        success: false,
        error: rejectionReason || 'Could not record ballot. Please check your connection and retry.',
      };
    }

    const savedVoter: Voter = txResult.snapshot.val();
    cachedPostalVoters = { ...cachedPostalVoters, [voterId]: savedVoter };
    saveLocalStorage('kyc_election_postal_voters', cachedPostalVoters);
    saveLocalStorage('kyc_election_voters', cachedPostalVoters);

    // 3. Atomically increment ONLY selected candidate counts + postal ballot counters
    await Promise.all([
      ...selectedCandidateIds.map((candId) => adjustCounterTx(`live_tallies/${candId}`, 1)),
      ...selectedCandidateIds.map((candId) => adjustCounterTx(`published_tallies/${candId}`, 1)),
      adjustCounterTx('meta/total_postal_ballots_cast', 1),
      adjustCounterTx('meta/total_ballots_cast', 1),
    ]);

    const hash = 'KYC-PB-' + Math.random().toString(36).substring(2, 9).toUpperCase();
    return { success: true, confirmationHash: hash };
  } catch (e: any) {
    console.error('castPostalBallot error:', e);
    return {
      success: false,
      error: e?.message || 'Network error while submitting your ballot. Please retry.',
    };
  }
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
  cachedMeta = { ...cachedMeta, status: newStatus };
  saveLocalStorage('kyc_election_meta', cachedMeta);
  if (newStatus === 'CLOSED') {
    update(ref(rtdb, 'meta'), { status: 'CLOSED' }).catch(e => console.error(e));
    flushLiveToPublished(cachedMeta);
  } else {
    update(ref(rtdb, 'meta'), { status: 'OPEN' }).catch(e => console.error(e));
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
