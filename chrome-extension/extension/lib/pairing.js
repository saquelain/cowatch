// One-time pairing codes like `K7P-Q2M`, compatible with the CoWatch Android app.
// The alphabet leaves out look-alikes (0/O, 1/I/L) so codes are easy to read out loud.

export const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 6;
export const CODE_EXPIRY_MS = 10 * 60 * 1000;
const PEER_PREFIX = 'cowatch-v1-';

function randomChars(n) {
  const out = [];
  const buf = new Uint32Array(n);
  crypto.getRandomValues(buf);
  for (let i = 0; i < n; i++) out.push(ALPHABET[buf[i] % ALPHABET.length]);
  return out.join('');
}

export function generateCode() {
  return randomChars(CODE_LENGTH);
}

/** Accepts what people type: lowercase, spaces, dashes. */
export function normalizeCode(input) {
  return String(input ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, CODE_LENGTH);
}

export function isValidCode(code) {
  return code.length === CODE_LENGTH && [...code].every((c) => ALPHABET.includes(c));
}

export function formatCode(code) {
  return code.length === CODE_LENGTH ? `${code.slice(0, 3)}-${code.slice(3)}` : code;
}

/** The id the host registers on the signaling server. */
export function hostPeerId(code) {
  return PEER_PREFIX + code.toLowerCase();
}

export function guestPeerId() {
  return PEER_PREFIX + 'guest-' + randomChars(12).toLowerCase();
}

export function newConnectionId() {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return 'mc_' + [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}
