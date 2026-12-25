/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getDatabase, ref, set, get, onValue, update, remove } from 'firebase/database';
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

export interface ElectionMeta {
  club_name: string;
  status: 'OPEN' | 'CLOSED';
  total_ballots_cast: number;
  last_published_at_vote: number;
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

const DEFAULT_VOTERS: Record<string, Voter> = {
  'KYC-101': { id: 'KYC-101', name: 'Rajesh Sharma', is_postal: false, pin: '4821', has_voted: true, channel: 'EVM', voted_at: '2026-03-30T10:15:00Z', casted_vote: '1,0,1,0,1,0,1,0,1,0,1,0,0,0' },
  'KYC-102': { id: 'KYC-102', name: 'Biplab Sen', is_postal: false, pin: '9372', has_voted: true, channel: 'EVM', voted_at: '2026-03-30T10:22:00Z', casted_vote: '1,0,1,0,1,0,1,0,1,0,1,0,0,0' },
  'KYC-103': { id: 'KYC-103', name: 'Alok Nandi', is_postal: false, pin: '1948', has_voted: true, channel: 'EVM', voted_at: '2026-03-30T10:30:00Z', casted_vote: '0,1,1,0,1,0,1,0,1,0,0,1,0,0' },
  'KYC-104': { id: 'KYC-104', name: 'Partha Karmakar', is_postal: false, pin: '5561', has_voted: false },
  'KYC-105': { id: 'KYC-105', name: 'Kunal Das', is_postal: false, pin: '7723', has_voted: false },
  'KYC-201': { id: 'KYC-201', name: 'Sudipto Banerjee', is_postal: true, voter_country: 'United Arab Emirates', voter_contact: '+971500000201', pin: '889900', has_voted: true, channel: 'POSTAL', voted_at: '2026-03-30T09:12:00Z', casted_vote: '0,1,1,0,0,1,1,0,0,1,0,0,1,0' },
  'KYC-202': { id: 'KYC-202', name: 'Ayan Mukherjee', is_postal: true, voter_country: 'United Kingdom', voter_contact: '+447700900202', pin: '112233', has_voted: true, channel: 'POSTAL', voted_at: '2026-03-30T09:45:00Z', casted_vote: '0,1,0,1,0,1,0,1,0,1,0,0,0,1' },
  'KYC-203': { id: 'KYC-203', name: 'Debojyoti Ray', is_postal: true, voter_country: 'Singapore', voter_contact: '+6581000203', pin: '445566', has_voted: false },
  'KYC-204': { id: 'KYC-204', name: 'Arnab Kundu', is_postal: true, voter_country: 'United States', voter_contact: '+12025550204', pin: '778899', has_voted: false },
  'KYC-205': { id: 'KYC-205', name: 'Soumitra Guha', is_postal: true, voter_country: 'Canada', voter_contact: '+14165550205', pin: '334455', has_voted: false },
};

const DEFAULT_META: ElectionMeta = {
  club_name: 'Kalaigobindopur Youth Club',
  status: 'OPEN',
  total_ballots_cast: 5,
  last_published_at_vote: 3,
  pin: '1234',
  s_question: '',
};

const DEFAULT_LIVE_TALLIES: Record<string, number> = {
  cand_01: 2, cand_02: 3,
  cand_03: 4, cand_04: 1,
  cand_05: 3, cand_06: 2,
  cand_07: 4, cand_08: 1,
  cand_09: 3, cand_10: 2,
  cand_11: 2, cand_12: 1, cand_13: 1, cand_14: 1
};

const DEFAULT_PUBLISHED_TALLIES: Record<string, number> = {
  cand_01: 1, cand_02: 2,
  cand_03: 2, cand_04: 1,
  cand_05: 2, cand_06: 1,
  cand_07: 2, cand_08: 1,
  cand_09: 2, cand_10: 1,
  cand_11: 1, cand_12: 1, cand_13: 1, cand_14: 0
};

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
  const isPostal = hasBooleanFlag ? raw.is_postal : raw?.mode === 'ABROAD_POSTAL';

  const cleanVoter: Voter = {
    id: String(raw?.id ?? ''),
    name: String(raw?.name ?? ''),
    is_postal: Boolean(isPostal),
    pin: String(raw?.pin ?? ''),
    has_voted: Boolean(raw?.has_voted),
  };

  if (cleanVoter.is_postal) {
    const country = typeof raw?.voter_country === 'string' ? raw.voter_country.trim() : '';
    const contact = typeof raw?.voter_contact === 'string' ? raw.voter_contact.trim() : '';
    if (country) cleanVoter.voter_country = country;
    if (contact) cleanVoter.voter_contact = contact;
  }

  const prUrl = typeof raw?.pr_url === 'string' ? raw.pr_url.trim() : '';
  if (prUrl) cleanVoter.pr_url = prUrl;

  if (raw?.channel === 'EVM' || raw?.channel === 'POSTAL') cleanVoter.channel = raw.channel;
  if (typeof raw?.voted_at === 'string' && raw.voted_at) cleanVoter.voted_at = raw.voted_at;
  if (typeof raw?.casted_vote === 'string' && raw.casted_vote) cleanVoter.casted_vote = raw.casted_vote;

  return {
    voter: cleanVoter,
    migrated: Boolean(hasLegacyMode || !hasBooleanFlag),
  };
}

function normalizeVotersCollection(rawMap: Record<string, any>): { voters: Record<string, Voter>; migrated: boolean } {
  const voters: Record<string, Voter> = {};
  let anyMigrated = false;
  Object.values(rawMap || {}).forEach((raw: any) => {
    if (!raw || !raw.id) return;
    const { voter, migrated } = normalizeVoterRecord(raw);
    if (migrated) anyMigrated = true;
    voters[voter.id] = voter;
  });
  return { voters, migrated: anyMigrated };
}

let cachedSeats: Record<string, Seat> = loadStorage('kyc_election_seats', DEFAULT_SEATS);
let cachedCandidates: Record<string, Candidate> = loadStorage('kyc_election_candidates', DEFAULT_CANDIDATES);
let cachedCandidateIndexMap: CandidateIndexEntry[] = loadStorage(
  'kyc_election_candidate_index_map',
  buildDefaultCandidateIndexMap(cachedCandidates)
);
const initialVotersLoaded = normalizeVotersCollection(loadStorage('kyc_election_voters', DEFAULT_VOTERS));
let cachedVoters: Record<string, Voter> = initialVotersLoaded.voters;
if (initialVotersLoaded.migrated) {
  try {
    localStorage.setItem('kyc_election_voters', JSON.stringify(cachedVoters));
  } catch {
    // ignore storage quota errors during initial migration
  }
}
function normalizeMetaRecord(raw: any): { meta: ElectionMeta; migrated: boolean } {
  const hasPin = typeof raw?.pin === 'string' && raw.pin.trim().length > 0;
  const hasSQuestion = typeof raw?.s_question === 'string';
  const cleanMeta: ElectionMeta = {
    club_name: typeof raw?.club_name === 'string' && raw.club_name ? raw.club_name : DEFAULT_META.club_name,
    status: raw?.status === 'CLOSED' ? 'CLOSED' : 'OPEN',
    total_ballots_cast: typeof raw?.total_ballots_cast === 'number' ? raw.total_ballots_cast : 0,
    last_published_at_vote: typeof raw?.last_published_at_vote === 'number' ? raw.last_published_at_vote : 0,
    pin: hasPin ? raw.pin.trim() : DEFAULT_META.pin,
    s_question: hasSQuestion ? raw.s_question : DEFAULT_META.s_question,
  };
  return {
    meta: cleanMeta,
    migrated: Boolean(!hasPin || !hasSQuestion),
  };
}

const initialMetaLoaded = normalizeMetaRecord(loadStorage('kyc_election_meta', DEFAULT_META));
let cachedMeta: ElectionMeta = initialMetaLoaded.meta;
if (initialMetaLoaded.migrated) {
  try {
    localStorage.setItem('kyc_election_meta', JSON.stringify(cachedMeta));
  } catch {
    // ignore storage quota errors during initial migration
  }
}
let cachedLiveTallies: Record<string, number> = loadStorage('kyc_election_live_tallies', DEFAULT_LIVE_TALLIES);
let cachedPublishedTallies: Record<string, number> = loadStorage('kyc_election_published_tallies', DEFAULT_PUBLISHED_TALLIES);
let cachedBoothSession: BoothSession = loadStorage('kyc_election_booth_session', DEFAULT_BOOTH_SESSION);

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
          if (!deletedSeatIds.has(s.id)) filtered[s.id] = s;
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
          if (!deletedCandidateIds.has(c.id)) filtered[c.id] = c;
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
        const filtered: Record<string, Voter> = {};
        let anyMigrated = false;
        Object.values(val as Record<string, any>).forEach(raw => {
          if (!raw || !raw.id || deletedVoterIds.has(raw.id)) return;
          const { voter, migrated } = normalizeVoterRecord(raw);
          if (migrated) anyMigrated = true;
          filtered[voter.id] = voter;
        });
        cachedVoters = filtered;
        saveLocalStorage('kyc_election_voters', filtered);
        if (anyMigrated) {
          set(ref(rtdb, 'voters'), filtered).catch(() => {});
        }
      } else if (!localStorage.getItem('kyc_election_voters') && deletedVoterIds.size === 0) {
        set(ref(rtdb, 'voters'), DEFAULT_VOTERS).catch(() => {});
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
    // Attempt test write
    await set(ref(rtdb, '_test_ping'), { time: new Date().toISOString() });

    await set(ref(rtdb, 'seats'), cachedSeats);
    await set(ref(rtdb, 'candidates'), cachedCandidates);
    await set(ref(rtdb, 'candidate_index_map'), cachedCandidateIndexMap);
    await set(ref(rtdb, 'voters'), cachedVoters);
    await set(ref(rtdb, 'meta'), cachedMeta);
    await set(ref(rtdb, 'live_tallies'), cachedLiveTallies);
    await set(ref(rtdb, 'published_tallies'), cachedPublishedTallies);
    await set(ref(rtdb, 'booth_session'), cachedBoothSession);

    return { success: true };
  } catch (e: any) {
    console.error('RTDB sync failed:', e);
    return { 
      success: false, 
      error: e.message || 'Network or Database permission error',
      details: `Target URL: ${databaseURL}. Please check if Realtime Database is enabled in your Firebase console and rules permit read/write.`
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

export function getVoters(): Record<string, Voter> {
  return cachedVoters;
}

export function saveVoters(voters: Record<string, Voter>): void {
  cachedVoters = voters;
  saveLocalStorage('kyc_election_voters', voters);
  set(ref(rtdb, 'voters'), voters).catch(e => console.error(e));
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

  // Mark slot inactive inside candidate_index_map so indices never shift to another candidate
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

// CRUD for Voters
export function addVoterRecord(voter: Voter): void {
  deletedVoterIds.delete(voter.id);
  const { voter: cleanVoter } = normalizeVoterRecord(voter);
  const voters = { ...getVoters(), [cleanVoter.id]: cleanVoter };
  saveVoters(voters);
}

export function updateVoterRecord(voter: Voter): void {
  const voters = { ...getVoters() };
  if (voters[voter.id]) {
    const { voter: cleanVoter } = normalizeVoterRecord(voter);
    voters[cleanVoter.id] = cleanVoter;
    saveVoters(voters);
  }
}

export function deleteVoterRecord(voterId: string): void {
  deletedVoterIds.add(voterId);
  const voters = { ...getVoters() };
  const voter = voters[voterId];

  if (voter && voter.has_voted && voter.casted_vote) {
    const live = { ...getLiveTallies() };
    const published = { ...getPublishedTallies() };
    const meta = { ...getElectionMeta() };
    const indexMap = ensureCandidateIndexMapSync(getCandidates(), false);

    const voteBits = voter.casted_vote.split(',').map(s => s.trim());
    const wasPublished =
      voter.channel === 'POSTAL' || meta.total_ballots_cast <= meta.last_published_at_vote;

    voteBits.forEach((bit, idx) => {
      if (bit === '1') {
        const slot = indexMap.find(entry => entry.index === idx);
        if (slot && slot.active && slot.cand_id) {
          const candId = slot.cand_id;
          if (live[candId] && live[candId] > 0) {
            live[candId] -= 1;
          }
          if (wasPublished && published[candId] && published[candId] > 0) {
            published[candId] -= 1;
          }
          if (published[candId] > (live[candId] || 0)) {
            published[candId] = live[candId] || 0;
          }
        }
      }
    });

    meta.total_ballots_cast = Math.max(0, meta.total_ballots_cast - 1);
    if (wasPublished) {
      meta.last_published_at_vote = Math.max(0, meta.last_published_at_vote - 1);
    }
    meta.last_published_at_vote = Math.min(meta.last_published_at_vote, meta.total_ballots_cast);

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
  cachedVoters = voters;
  saveLocalStorage('kyc_election_voters', voters);
  set(ref(rtdb, `voters/${voterId}`), null).catch(() => {});
  remove(ref(rtdb, `voters/${voterId}`)).catch(() => {});
  window.dispatchEvent(new Event('storage_updated'));
}

export function revokeVoterVote(voterId: string): { success: boolean; error?: string } {
  const voters = { ...getVoters() };
  const voter = voters[voterId];
  if (!voter) {
    return { success: false, error: 'Voter not found.' };
  }
  if (!voter.has_voted) {
    return { success: false, error: 'Voter has not cast a ballot yet.' };
  }

  if (voter.casted_vote) {
    const live = { ...getLiveTallies() };
    const published = { ...getPublishedTallies() };
    const meta = { ...getElectionMeta() };
    const indexMap = ensureCandidateIndexMapSync(getCandidates(), false);

    const voteBits = voter.casted_vote.split(',').map(s => s.trim());
    const wasPublished =
      voter.channel === 'POSTAL' || meta.total_ballots_cast <= meta.last_published_at_vote;

    voteBits.forEach((bit, idx) => {
      if (bit === '1') {
        const slot = indexMap.find(entry => entry.index === idx);
        if (slot && slot.active && slot.cand_id) {
          const candId = slot.cand_id;
          if (live[candId] && live[candId] > 0) {
            live[candId] -= 1;
          }
          if (wasPublished && published[candId] && published[candId] > 0) {
            published[candId] -= 1;
          }
          if (published[candId] > (live[candId] || 0)) {
            published[candId] = live[candId] || 0;
          }
        }
      }
    });

    meta.total_ballots_cast = Math.max(0, meta.total_ballots_cast - 1);
    if (wasPublished) {
      meta.last_published_at_vote = Math.max(0, meta.last_published_at_vote - 1);
    }
    meta.last_published_at_vote = Math.min(meta.last_published_at_vote, meta.total_ballots_cast);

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

  // Reset voting status cleanly without undefined fields in RTDB
  const { channel: _c, voted_at: _vt, casted_vote: _cv, ...base } = voter;
  const updatedVoter: Voter = {
    ...base,
    has_voted: false,
  };

  voters[voterId] = updatedVoter;
  cachedVoters = voters;
  saveLocalStorage('kyc_election_voters', voters);
  set(ref(rtdb, `voters/${voterId}`), updatedVoter).catch(() => {});
  window.dispatchEvent(new Event('storage_updated'));

  return { success: true };
}

export async function resetElectionSystem(): Promise<void> {
  deletedSeatIds.clear();
  deletedCandidateIds.clear();
  deletedVoterIds.clear();

  const meta: ElectionMeta = {
    ...getElectionMeta(),
    total_ballots_cast: 0,
    last_published_at_vote: 0,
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

  const cleanIndexMap = buildDefaultCandidateIndexMap(candidates);
  cachedCandidateIndexMap = cleanIndexMap;

  const currentVoters = getVoters();
  const cleanVoters: Record<string, Voter> = {};
  Object.keys(currentVoters).forEach(vId => {
    const { channel: _c, voted_at: _vt, casted_vote: _cv, ...base } = currentVoters[vId];
    cleanVoters[vId] = {
      ...base,
      has_voted: false,
    };
  });
  cachedVoters = cleanVoters;

  const booth: BoothSession = {
    unlocked: false,
    active_voter_id: null,
    current_seat_index: 0,
  };
  cachedBoothSession = booth;

  saveLocalStorage('kyc_election_meta', meta);
  saveLocalStorage('kyc_election_live_tallies', live);
  saveLocalStorage('kyc_election_published_tallies', published);
  saveLocalStorage('kyc_election_candidate_index_map', cleanIndexMap);
  saveLocalStorage('kyc_election_voters', cleanVoters);
  saveLocalStorage('kyc_election_booth_session', booth);

  window.dispatchEvent(new Event('storage_updated'));

  await Promise.all([
    set(ref(rtdb, 'meta'), meta).catch(() => {}),
    set(ref(rtdb, 'live_tallies'), live).catch(() => {}),
    set(ref(rtdb, 'published_tallies'), published).catch(() => {}),
    set(ref(rtdb, 'candidate_index_map'), cleanIndexMap).catch(() => {}),
    set(ref(rtdb, 'voters'), cleanVoters).catch(() => {}),
    set(ref(rtdb, 'booth_session'), booth).catch(() => {}),
  ]);
}

export function generateVoterCredentials(isPostal: boolean): { id: string; pin: string } {
  const prefix = isPostal ? 'KYC-2' : 'KYC-1';
  const randNum = Math.floor(100 + Math.random() * 900);
  const id = `${prefix}${randNum}`;
  const pin = Math.floor(100000 + Math.random() * 900000).toString();
  return { id, pin };
}

function registerBallotCast(selectedCandidateIds: string[], channel: 'EVM' | 'POSTAL', voterId: string): void {
  const meta = { ...getElectionMeta() };
  const live = { ...getLiveTallies() };
  const voters = { ...getVoters() };
  const indexMap = ensureCandidateIndexMapSync(getCandidates(), true);

  const maxIdx = indexMap.reduce((max, e) => Math.max(max, e.index), -1);
  const voteArray = Array.from({ length: Math.max(0, maxIdx + 1) }, () => '0');

  selectedCandidateIds.forEach(candId => {
    live[candId] = (live[candId] || 0) + 1;
    set(ref(rtdb, `live_tallies/${candId}`), live[candId]).catch(e => console.error(e));

    const slot = indexMap.find(entry => entry.cand_id === candId && entry.active);
    if (slot) {
      voteArray[slot.index] = '1';
    }
  });

  const castedVoteString = voteArray.join(',');
  meta.total_ballots_cast += 1;

  if (voters[voterId]) {
    voters[voterId] = {
      ...voters[voterId],
      has_voted: true,
      channel,
      voted_at: new Date().toISOString(),
      casted_vote: castedVoteString,
    };
    set(ref(rtdb, `voters/${voterId}`), voters[voterId]).catch(e => console.error(e));
  }

  cachedLiveTallies = live;
  saveLocalStorage('kyc_election_live_tallies', live);
  saveVoters(voters);

  if (channel === 'POSTAL') {
    // Abroad Postal votes display in real time immediately
    flushLiveToPublished(meta);
  } else {
    // In-Person EVM votes follow the 3-vote batch reveal protocol
    if (meta.total_ballots_cast > 0 && meta.total_ballots_cast % 3 === 0 && meta.total_ballots_cast !== meta.last_published_at_vote) {
      flushLiveToPublished(meta);
    } else {
      saveElectionMeta(meta);
    }
  }
}

export function flushLiveToPublished(metaOverride?: ElectionMeta): void {
  const meta = metaOverride || { ...getElectionMeta() };
  const live = { ...getLiveTallies() };
  
  cachedPublishedTallies = { ...live };
  saveLocalStorage('kyc_election_published_tallies', cachedPublishedTallies);
  set(ref(rtdb, 'published_tallies'), live).catch(e => console.error(e));

  meta.last_published_at_vote = meta.total_ballots_cast;
  saveElectionMeta(meta);
}

export function forcePublish(): void {
  flushLiveToPublished();
}

export function castPostalBallot(voterId: string, selections: Record<string, string>): { success: boolean; error?: string; confirmationHash?: string } {
  const voters = getVoters();
  const voter = voters[voterId];
  const meta = getElectionMeta();

  if (meta.status !== 'OPEN') {
    return { success: false, error: 'Election is closed.' };
  }
  if (!voter) {
    return { success: false, error: 'Invalid Voting ID.' };
  }
  if (!voter.is_postal) {
    return { success: false, error: 'Voter is designated for In-Person EVM booth voting.' };
  }
  if (voter.has_voted) {
    return { success: false, error: 'Voter has already cast their ballot.' };
  }

  const selectedCandidateIds = Object.values(selections);
  if (selectedCandidateIds.length === 0) {
    return { success: false, error: 'Please select candidates.' };
  }

  registerBallotCast(selectedCandidateIds, 'POSTAL', voterId);

  const hash = 'KYC-PB-' + Math.random().toString(36).substring(2, 9).toUpperCase();
  return { success: true, confirmationHash: hash };
}

export function authorizeBooth(voterId: string): { success: boolean; error?: string } {
  const voters = getVoters();
  const voter = voters[voterId];
  const meta = getElectionMeta();

  if (meta.status !== 'OPEN') {
    return { success: false, error: 'Election is closed.' };
  }
  if (!voter) {
    return { success: false, error: 'Voter ID not found.' };
  }
  if (voter.is_postal) {
    return { success: false, error: 'Voter is Abroad Postal.' };
  }
  if (voter.has_voted) {
    return { success: false, error: 'Voter already voted.' };
  }

  saveBoothSession({
    unlocked: true,
    active_voter_id: voterId,
    current_seat_index: 0,
  });

  return { success: true };
}

export function castBoothVote(selections: Record<string, string>): { success: boolean; error?: string } {
  const session = getBoothSession();
  if (!session.unlocked || !session.active_voter_id) {
    return { success: false, error: 'No active booth session.' };
  }

  const selectedCandidateIds = Object.values(selections);
  registerBallotCast(selectedCandidateIds, 'EVM', session.active_voter_id);

  saveBoothSession({
    unlocked: false,
    active_voter_id: null,
    current_seat_index: 0,
  });

  return { success: true };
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
