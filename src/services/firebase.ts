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

export interface Voter {
  id: string;
  name: string;
  mode: 'IN_PERSON' | 'ABROAD_POSTAL';
  pin: string;
  has_voted: boolean;
  channel?: 'EVM' | 'POSTAL';
  voted_at?: string;
  voted_selections?: Record<string, string>;
}

export interface ElectionMeta {
  club_name: string;
  status: 'OPEN' | 'CLOSED';
  total_ballots_cast: number;
  last_published_at_vote: number;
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
  'KYC-101': { id: 'KYC-101', name: 'Rajesh Sharma', mode: 'IN_PERSON', pin: '4821', has_voted: true, channel: 'EVM', voted_at: '2026-03-30T10:15:00Z' },
  'KYC-102': { id: 'KYC-102', name: 'Biplab Sen', mode: 'IN_PERSON', pin: '9372', has_voted: true, channel: 'EVM', voted_at: '2026-03-30T10:22:00Z' },
  'KYC-103': { id: 'KYC-103', name: 'Alok Nandi', mode: 'IN_PERSON', pin: '1948', has_voted: true, channel: 'EVM', voted_at: '2026-03-30T10:30:00Z' },
  'KYC-104': { id: 'KYC-104', name: 'Partha Karmakar', mode: 'IN_PERSON', pin: '5561', has_voted: false },
  'KYC-105': { id: 'KYC-105', name: 'Kunal Das', mode: 'IN_PERSON', pin: '7723', has_voted: false },
  'KYC-201': { id: 'KYC-201', name: 'Sudipto Banerjee (Dubai)', mode: 'ABROAD_POSTAL', pin: '889900', has_voted: true, channel: 'POSTAL', voted_at: '2026-03-30T09:12:00Z' },
  'KYC-202': { id: 'KYC-202', name: 'Ayan Mukherjee (London)', mode: 'ABROAD_POSTAL', pin: '112233', has_voted: true, channel: 'POSTAL', voted_at: '2026-03-30T09:45:00Z' },
  'KYC-203': { id: 'KYC-203', name: 'Debojyoti Ray (Singapore)', mode: 'ABROAD_POSTAL', pin: '445566', has_voted: false },
  'KYC-204': { id: 'KYC-204', name: 'Arnab Kundu (USA)', mode: 'ABROAD_POSTAL', pin: '778899', has_voted: false },
  'KYC-205': { id: 'KYC-205', name: 'Soumitra Guha (Canada)', mode: 'ABROAD_POSTAL', pin: '334455', has_voted: false },
};

const DEFAULT_META: ElectionMeta = {
  club_name: 'Kalaigobindopur Youth Club',
  status: 'OPEN',
  total_ballots_cast: 5,
  last_published_at_vote: 3,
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

let cachedSeats: Record<string, Seat> = loadStorage('kyc_election_seats', DEFAULT_SEATS);
let cachedCandidates: Record<string, Candidate> = loadStorage('kyc_election_candidates', DEFAULT_CANDIDATES);
let cachedVoters: Record<string, Voter> = loadStorage('kyc_election_voters', DEFAULT_VOTERS);
let cachedMeta: ElectionMeta = loadStorage('kyc_election_meta', DEFAULT_META);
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

export function initRTDBSync() {
  try {
    onValue(ref(rtdb, 'seats'), (snapshot) => {
      const val = snapshot.val();
      if (val) {
        cachedSeats = val;
        saveLocalStorage('kyc_election_seats', val);
      } else {
        set(ref(rtdb, 'seats'), DEFAULT_SEATS).catch(() => {});
      }
    });

    onValue(ref(rtdb, 'candidates'), (snapshot) => {
      const val = snapshot.val();
      if (val) {
        cachedCandidates = val;
        saveLocalStorage('kyc_election_candidates', val);
      } else {
        set(ref(rtdb, 'candidates'), DEFAULT_CANDIDATES).catch(() => {});
      }
    });

    onValue(ref(rtdb, 'voters'), (snapshot) => {
      const val = snapshot.val();
      if (val) {
        cachedVoters = val;
        saveLocalStorage('kyc_election_voters', val);
      } else {
        set(ref(rtdb, 'voters'), DEFAULT_VOTERS).catch(() => {});
      }
    });

    onValue(ref(rtdb, 'meta'), (snapshot) => {
      const val = snapshot.val();
      if (val) {
        cachedMeta = val;
        saveLocalStorage('kyc_election_meta', val);
      } else {
        set(ref(rtdb, 'meta'), DEFAULT_META).catch(() => {});
      }
    });

    onValue(ref(rtdb, 'live_tallies'), (snapshot) => {
      const val = snapshot.val();
      if (val) {
        cachedLiveTallies = val;
        saveLocalStorage('kyc_election_live_tallies', val);
      } else {
        set(ref(rtdb, 'live_tallies'), DEFAULT_LIVE_TALLIES).catch(() => {});
      }
    });

    onValue(ref(rtdb, 'published_tallies'), (snapshot) => {
      const val = snapshot.val();
      if (val) {
        cachedPublishedTallies = val;
        saveLocalStorage('kyc_election_published_tallies', val);
      } else {
        set(ref(rtdb, 'published_tallies'), DEFAULT_PUBLISHED_TALLIES).catch(() => {});
      }
    });

    onValue(ref(rtdb, 'booth_session'), (snapshot) => {
      const val = snapshot.val();
      if (val) {
        cachedBoothSession = val;
        saveLocalStorage('kyc_election_booth_session', val);
      } else {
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
  cachedMeta = meta;
  saveLocalStorage('kyc_election_meta', meta);
  set(ref(rtdb, 'meta'), meta).catch(e => console.error(e));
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

// CRUD for Seats
export function addSeat(seat: Seat): void {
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
  const candidates = { ...getCandidates(), [candidate.id]: candidate };
  saveCandidates(candidates);
}

export function updateCandidate(candidate: Candidate): void {
  const candidates = { ...getCandidates() };
  if (candidates[candidate.id]) {
    candidates[candidate.id] = candidate;
    saveCandidates(candidates);
  }
}

export function deleteCandidate(candId: string): void {
  const candidates = { ...getCandidates() };
  delete candidates[candId];
  cachedCandidates = candidates;
  saveLocalStorage('kyc_election_candidates', candidates);
  set(ref(rtdb, `candidates/${candId}`), null).catch(() => {});
  remove(ref(rtdb, `candidates/${candId}`)).catch(() => {});
  window.dispatchEvent(new Event('storage_updated'));
}

// CRUD for Voters
export function addVoterRecord(voter: Voter): void {
  const voters = { ...getVoters(), [voter.id]: voter };
  saveVoters(voters);
}

export function updateVoterRecord(voter: Voter): void {
  const voters = { ...getVoters() };
  if (voters[voter.id]) {
    voters[voter.id] = voter;
    saveVoters(voters);
  }
}

export function deleteVoterRecord(voterId: string): void {
  const voters = { ...getVoters() };
  const voter = voters[voterId];

  if (voter && voter.has_voted && voter.voted_selections) {
    const live = { ...getLiveTallies() };
    const published = { ...getPublishedTallies() };
    const meta = { ...getElectionMeta() };

    Object.values(voter.voted_selections).forEach(candId => {
      if (live[candId] && live[candId] > 0) live[candId] -= 1;
      if (published[candId] && published[candId] > 0) published[candId] -= 1;
    });

    meta.total_ballots_cast = Math.max(0, meta.total_ballots_cast - 1);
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

export function resetElectionSystem(): void {
  const meta = { ...getElectionMeta() };
  meta.total_ballots_cast = 0;
  meta.last_published_at_vote = 0;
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

  const voters = { ...getVoters() };
  Object.keys(voters).forEach(vId => {
    voters[vId] = {
      ...voters[vId],
      has_voted: false,
      channel: undefined,
      voted_at: undefined,
      voted_selections: undefined,
    };
  });
  cachedVoters = voters;

  const booth: BoothSession = {
    unlocked: false,
    active_voter_id: null,
    current_seat_index: 0,
  };
  cachedBoothSession = booth;

  saveLocalStorage('kyc_election_meta', meta);
  saveLocalStorage('kyc_election_live_tallies', live);
  saveLocalStorage('kyc_election_published_tallies', published);
  saveLocalStorage('kyc_election_voters', voters);
  saveLocalStorage('kyc_election_booth_session', booth);

  set(ref(rtdb, 'meta'), meta).catch(() => {});
  set(ref(rtdb, 'live_tallies'), live).catch(() => {});
  set(ref(rtdb, 'published_tallies'), published).catch(() => {});
  set(ref(rtdb, 'voters'), voters).catch(() => {});
  set(ref(rtdb, 'booth_session'), booth).catch(() => {});

  window.dispatchEvent(new Event('storage_updated'));
}

export function generateVoterCredentials(mode: 'IN_PERSON' | 'ABROAD_POSTAL'): { id: string; pin: string } {
  const prefix = mode === 'IN_PERSON' ? 'KYC-1' : 'KYC-2';
  const randNum = Math.floor(100 + Math.random() * 900);
  const id = `${prefix}${randNum}`;
  const pin = Math.floor(100000 + Math.random() * 900000).toString();
  return { id, pin };
}

function registerBallotCast(selectedCandidateIds: string[], channel: 'EVM' | 'POSTAL', voterId: string, selections: Record<string, string>): void {
  const meta = { ...getElectionMeta() };
  const live = { ...getLiveTallies() };
  const voters = { ...getVoters() };

  selectedCandidateIds.forEach(candId => {
    live[candId] = (live[candId] || 0) + 1;
    set(ref(rtdb, `live_tallies/${candId}`), live[candId]).catch(e => console.error(e));
  });

  meta.total_ballots_cast += 1;

  if (voters[voterId]) {
    voters[voterId] = {
      ...voters[voterId],
      has_voted: true,
      channel,
      voted_at: new Date().toISOString(),
      voted_selections: selections,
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
  if (voter.mode !== 'ABROAD_POSTAL') {
    return { success: false, error: 'Voter is designated for In-Person EVM booth voting.' };
  }
  if (voter.has_voted) {
    return { success: false, error: 'Voter has already cast their ballot.' };
  }

  const selectedCandidateIds = Object.values(selections);
  if (selectedCandidateIds.length === 0) {
    return { success: false, error: 'Please select candidates.' };
  }

  registerBallotCast(selectedCandidateIds, 'POSTAL', voterId, selections);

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
  if (voter.mode !== 'IN_PERSON') {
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
  registerBallotCast(selectedCandidateIds, 'EVM', session.active_voter_id, selections);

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
