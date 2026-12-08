// Plan with friends: a plan is packed into a share link, so no server or login is needed.
// Bids are only included when the student opts in.
import { catalogById } from './catalog.mjs';

const storeKey = 'biddit.hsg.friends.v1';
const MAX_FRIENDS = 20;

function toBase64Url(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function fromBase64Url(text) {
  const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder().decode(Uint8Array.from(binary, ch => ch.charCodeAt(0)));
}

/** Clean up anything read from a link or storage: names are capped, unknown courses dropped. */
function sanitize(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const name = String(raw.n ?? raw.name ?? '').trim().slice(0, 30) || 'A friend';
  const list = Array.isArray(raw.c ?? raw.courses) ? (raw.c ?? raw.courses) : [];
  const courses = [...new Set(list.filter(id => typeof id === 'string' && catalogById.has(id)))].slice(0, 50);
  const bids = {};
  const rawBids = raw.b ?? raw.bids;
  if (rawBids && typeof rawBids === 'object') {
    for (const id of courses) {
      const value = rawBids[id];
      if (Number.isSafeInteger(value) && value >= 0 && value <= 1_000_000) bids[id] = value;
    }
  }
  return courses.length ? { name, courses, bids } : null;
}

export function encodePlan({ name, courses, bids }) {
  const payload = { n: name || 'A friend', c: courses };
  if (bids) payload.b = bids;
  return toBase64Url(JSON.stringify(payload));
}

export function decodePlan(text) {
  const match = String(text).match(/#plan=([A-Za-z0-9_-]{1,4000})/);
  if (!match) return null;
  try { return sanitize(JSON.parse(fromBase64Url(match[1]))); } catch { return null; }
}

export function loadFriends() {
  try {
    const value = JSON.parse(localStorage.getItem(storeKey) || '{}');
    return {
      me: String(value.me ?? '').slice(0, 30),
      friends: (Array.isArray(value.friends) ? value.friends : []).map(sanitize).filter(Boolean).slice(0, MAX_FRIENDS),
    };
  } catch { return { me: '', friends: [] }; }
}

export function saveFriends(data) {
  try { localStorage.setItem(storeKey, JSON.stringify(data)); } catch { /* private mode: keep in memory */ }
}

export function addFriend(data, friend) {
  data.friends = [...data.friends.filter(f => f.name !== friend.name), friend].slice(-MAX_FRIENDS);
  saveFriends(data);
}

export function friendsTaking(data, courseId) {
  return data.friends.filter(friend => friend.courses.includes(courseId));
}
