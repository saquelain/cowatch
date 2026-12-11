'use strict';
/*
 * Starter game: tap the bouncing circle to score. Replace with your own game.
 * Shows how to use the shared kit: Kit.boot, saves, Synth sounds, toasts, modals and rewarded ads.
 */
const SAVE_KEY = 'new-game-save-v1';

Synth.define({
  ui() { Synth.tone(900, 0.05, { vol: 0.04 }); },
  hit() { Synth.tone(660, 0.08, { type: 'triangle', vol: 0.08, slide: 990 }); },
  miss() { Synth.tone(200, 0.12, { type: 'square', vol: 0.03, slide: 140 }); },
});

(() => {
  let S;                          // save data
  let cv, ctx, W = 1, H = 1;
  const ball = { x: 100, y: 100, vx: 180, vy: 140, r: 40 };

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function frame(dt) {
    ball.x += ball.vx * dt; ball.y += ball.vy * dt;
    if (ball.x < ball.r || ball.x > W - ball.r) ball.vx *= -1;
    if (ball.y < ball.r || ball.y > H - ball.r) ball.vy *= -1;
    ball.x = Math.max(ball.r, Math.min(W - ball.r, ball.x));
    ball.y = Math.max(ball.r, Math.min(H - ball.r, ball.y));

    ctx.fillStyle = '#18204d';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffb020';
    ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2); ctx.fill();
    Kit.$('#score').textContent = Fmt.num(S.score);
  }

  function tap(e) {
    const r = cv.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    if (Math.hypot(x - ball.x, y - ball.y) < ball.r * 1.2) {
      S.score += 1;
      Synth.play('hit');
      ball.vx *= 1.05; ball.vy *= 1.05;
      if (S.score % 10 === 0) { Kit.toast('⭐', `${S.score} points!`); Platform.happytime(); }
    } else {
      Synth.play('miss');
    }
  }

  Kit.boot({
    saveKey: SAVE_KEY,
    init() {
      S = Kit.loadSave(SAVE_KEY, { score: 0, settings: { sound: true } });
      Synth.setEnabled(S.settings.sound);
      cv = Kit.$('#cv');
      ctx = cv.getContext('2d');
      resize();
      window.addEventListener('resize', resize);
      cv.addEventListener('pointerdown', tap);
      Kit.$('#btn-sound').textContent = S.settings.sound ? '🔊' : '🔇';
      Kit.$('#btn-sound').addEventListener('click', () => {
        S.settings.sound = !S.settings.sound;
        Synth.setEnabled(S.settings.sound);
        Kit.$('#btn-sound').textContent = S.settings.sound ? '🔊' : '🔇';
      });
      Kit.$('#btn-bonus').addEventListener('click', () => {
        Platform.rewarded().then(ok => {
          if (!ok) return Kit.toast('🎬', 'No ad available right now');
          S.score += 25;
          Kit.toast('🎁', '+25 points!');
        });
      });
    },
    frame,
    save: () => S,
  });
})();
