import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  generateCode, normalizeCode, isValidCode, formatCode, hostPeerId, guestPeerId, ALPHABET, CODE_LENGTH,
} from '../../extension/lib/pairing.js';
import { msg, encode, decode, netflixTitleId, netflixWatchUrl, formatTime } from '../../extension/lib/protocol.js';
import { driftCorrection, DRIFT_THRESHOLD_MS } from '../../extension/lib/drift.js';
import { buildSignalingUrl, payloads, PeerJsSignaling } from '../../extension/lib/signaling.js';
import { defaultSettings, withDefaults, enabled, isOn, iceServers, FEATURES, DOCK_LAYOUTS } from '../../extension/lib/settings.js';

test('pairing codes are valid, readable and normalized', () => {
  for (let i = 0; i < 200; i++) {
    const c = generateCode();
    assert.equal(c.length, CODE_LENGTH);
    assert.ok(isValidCode(c), c);
    assert.ok(![...c].some((ch) => '01OIL'.includes(ch)));
  }
  assert.equal(normalizeCode(' k7p-q2m '), 'K7PQ2M');
  assert.equal(normalizeCode('k7p q2m extra'), 'K7PQ2M');
  assert.equal(formatCode('K7PQ2M'), 'K7P-Q2M');
  assert.equal(isValidCode('K7PQ2'), false);
  assert.equal(isValidCode('K7PQ2O'), false, 'O is not in the alphabet');
  assert.ok(!ALPHABET.includes('0'));
});

test('peer ids match the Android app', () => {
  assert.equal(hostPeerId('K7PQ2M'), 'cowatch-v1-k7pq2m');
  assert.match(guestPeerId(), /^cowatch-v1-guest-[a-z2-9]{12}$/);
});

test('sync messages use the Android wire format', () => {
  assert.equal(encode(msg.play(1234.4)), '{"t":"play","positionMs":1234}');
  assert.deepEqual(decode('{"t":"pause","positionMs":5000}'), { t: 'pause', positionMs: 5000 });
  assert.deepEqual(decode('{"t":"state","positionMs":10,"playing":true,"sentAtMs":99}'), { t: 'state', positionMs: 10, playing: true, sentAtMs: 99 });
  assert.deepEqual(decode(encode(msg.load('Movie', 'https://www.netflix.com/watch/1'))), { t: 'load', title: 'Movie', url: 'https://www.netflix.com/watch/1' });
  assert.deepEqual(decode('{"t":"load","title":"Local file","url":null,"streamId":"x","size":3}'), { t: 'load', title: 'Local file', url: null });
  assert.deepEqual(decode('{"t":"bye"}'), { t: 'bye' });
  assert.equal(decode('{"t":"play"}'), null, 'missing position');
  assert.equal(decode('{"t":"nope"}'), null);
  assert.equal(decode('not json'), null);
  assert.equal(decode('{"t":"chat","text":' + JSON.stringify('x'.repeat(5000)) + '}').text.length, 2000);
});

test('netflix title ids come from watch URLs only', () => {
  assert.equal(netflixTitleId('https://www.netflix.com/watch/81234567?trackId=1&tctx=2'), '81234567');
  assert.equal(netflixTitleId('https://www.netflix.com/de-en/watch/70143836'), '70143836');
  assert.equal(netflixTitleId('https://www.netflix.com/browse'), null);
  assert.equal(netflixTitleId('https://www.netflix.com/title/81234567'), null);
  assert.equal(netflixTitleId('https://evil.example/watch/123'), null);
  assert.equal(netflixTitleId('https://netflix.com.evil.example/watch/123'), null);
  assert.equal(netflixTitleId(null), null);
  assert.equal(netflixWatchUrl('42'), 'https://www.netflix.com/watch/42');
});

test('formatTime', () => {
  assert.equal(formatTime(0), '0:00');
  assert.equal(formatTime(65_000), '1:05');
  assert.equal(formatTime(3_725_000), '1:02:05');
});

test('drift correction: only the guest corrects, and only when far off', () => {
  const remote = { positionMs: 60_000, playing: true, sentAtMs: 1_000 };
  assert.equal(driftCorrection({ isHost: true, localPositionMs: 0, localPlaying: false, remote, nowMs: 1_000 }), null);
  assert.equal(driftCorrection({ isHost: false, localPositionMs: 60_500, localPlaying: true, remote, nowMs: 1_200 }), null);
  const far = driftCorrection({ isHost: false, localPositionMs: 50_000, localPlaying: true, remote, nowMs: 1_500 });
  assert.deepEqual(far, { seekToMs: 60_500, play: null });
  const paused = driftCorrection({ isHost: false, localPositionMs: 60_000, localPlaying: false, remote, nowMs: 1_000 });
  assert.deepEqual(paused, { seekToMs: null, play: true });
  const hostPaused = driftCorrection({
    isHost: false, localPositionMs: 60_000 + DRIFT_THRESHOLD_MS + 1, localPlaying: true,
    remote: { positionMs: 60_000, playing: false, sentAtMs: 0 }, nowMs: 50_000,
  });
  assert.deepEqual(hostPaused, { seekToMs: 60_000, play: false });
  // Transit time is capped so a stale message can't throw us far ahead.
  const stale = driftCorrection({ isHost: false, localPositionMs: 0, localPlaying: true, remote, nowMs: 100_000 });
  assert.equal(stale.seekToMs, 62_000);
});

test('signaling URL and PeerJS payload shapes', () => {
  assert.equal(buildSignalingUrl('0.peerjs.com', 'a', 't'), 'wss://0.peerjs.com/peerjs?key=peerjs&id=a&token=t&version=1.5.4');
  assert.equal(buildSignalingUrl('https://my.server/', 'a', 't'), 'wss://my.server/peerjs?key=peerjs&id=a&token=t&version=1.5.4');
  assert.equal(buildSignalingUrl('http://localhost:9000', 'a', 't'), 'ws://localhost:9000/peerjs?key=peerjs&id=a&token=t&version=1.5.4');
  assert.equal(buildSignalingUrl('ws://x:1', 'a', 't'), 'ws://x:1/peerjs?key=peerjs&id=a&token=t&version=1.5.4');

  const sdp = payloads.sdp('offer', 'v=0', 'mc_1', 'Sam');
  assert.deepEqual(sdp, { sdp: { type: 'offer', sdp: 'v=0' }, type: 'media', connectionId: 'mc_1', metadata: { name: 'Sam' } });
  assert.deepEqual(payloads.readSdp(sdp), { type: 'offer', sdp: 'v=0', name: 'Sam' });
  assert.equal(payloads.readSdp({ sdp: 'v=0' }), null);
  const cand = payloads.candidate({ candidate: 'candidate:1', sdpMid: null, sdpMLineIndex: 1 }, 'mc_1');
  assert.deepEqual(cand, { candidate: { candidate: 'candidate:1', sdpMid: '', sdpMLineIndex: 1 }, type: 'media', connectionId: 'mc_1' });
  assert.deepEqual(payloads.readCandidate(cand), { candidate: 'candidate:1', sdpMid: '', sdpMLineIndex: 1 });
});

test('signaling client parses server messages', () => {
  const seen = [];
  const sig = new PeerJsSignaling('x', 'me', {
    open: () => seen.push('open'),
    idTaken: () => seen.push('taken'),
    signal: (type, src) => seen.push(`${type}:${src}`),
    peerUnavailable: (id) => seen.push(`expire:${id}`),
    error: (m) => seen.push(`error:${m}`),
  });
  sig.handle('{"type":"OPEN"}');
  sig.handle('{"type":"ID-TAKEN"}');
  sig.handle('{"type":"OFFER","src":"guest","payload":{}}');
  sig.handle('{"type":"EXPIRE","src":"host"}');
  sig.handle('{"type":"ERROR","payload":{"msg":"bad"}}');
  sig.handle('{"type":"HEARTBEAT"}');
  sig.handle('garbage');
  assert.deepEqual(seen, ['open', 'taken', 'OFFER:guest', 'expire:host', 'error:bad']);
});

test('settings: defaults, parents and ICE servers', () => {
  const d = defaultSettings();
  assert.equal(d.dockLayout, 'right');
  for (const f of FEATURES) assert.equal(isOn(d, f.id), f.defaultOn);
  const off = withDefaults({ features: { playbackSync: false }, dockLayout: 'bogus' });
  assert.equal(off.dockLayout, 'right', 'unknown layouts fall back');
  assert.equal(enabled(off, 'autoResync'), false, 'child of a disabled feature is off');
  assert.equal(isOn(off, 'autoResync'), true);
  assert.equal(enabled(off, 'textChat'), true);
  assert.ok(DOCK_LAYOUTS.some((l) => l.id === 'left'));
  assert.deepEqual(iceServers(d), [{ urls: 'stun:stun.l.google.com:19302' }]);
  assert.deepEqual(iceServers({ stunUrl: '', turnUrl: 'turn:t:3478', turnUser: 'u', turnPassword: 'p' }), [{ urls: 'turn:t:3478', username: 'u', credential: 'p' }]);
});

test('camera errors say what to do', async () => {
  const { describeMediaError, mediaErrorString } = await import('../../extension/lib/media-error.js');
  const sys = describeMediaError(mediaErrorString(new DOMException('Permission denied by system', 'NotAllowedError')));
  assert.equal(sys.kind, 'system');
  assert.equal(sys.allow, false);
  assert.match(sys.text, /System Settings › Privacy & Security/);
  const browser = describeMediaError('NotAllowedError: Permission denied');
  assert.equal(browser.kind, 'browser');
  assert.equal(browser.allow, true);
  assert.match(browser.text, /site settings/);
  assert.equal(describeMediaError('NotAllowedError: Permission dismissed').kind, 'browser');
  assert.equal(describeMediaError('NotReadableError: Could not start video source').kind, 'busy');
  assert.equal(describeMediaError('NotFoundError: Requested device not found').kind, 'missing');
  assert.equal(mediaErrorString(null), null);
});
