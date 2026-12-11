'use strict';
/* Number and time formatting. */
const Fmt = (() => {
  const SUF = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc',
    'UDc', 'DDc', 'TDc', 'QaDc', 'QiDc', 'SxDc', 'SpDc', 'OcDc', 'NoDc', 'Vg'];
  let notation = 'short';

  function setNotation(n) { notation = n === 'sci' ? 'sci' : 'short'; }

  /** Floors to `d` decimals so we never show more than the player really has. */
  function floorTo(v, d) {
    const p = Math.pow(10, d);
    return (Math.floor(v * p + 1e-9) / p).toFixed(d);
  }

  function num(n, decimals = 0) {
    if (n === Infinity) return '∞';
    if (typeof n !== 'number' || !isFinite(n)) return '0';
    if (n < 0) return '-' + num(-n, decimals);
    if (n < 1000) {
      if (decimals > 0 && n < 100 && n % 1 !== 0) {
        return floorTo(n, decimals).replace(/\.?0+$/, '');
      }
      return String(Math.floor(n + 1e-9));
    }
    if (notation === 'sci') return n.toExponential(2).replace('e+', 'e');
    const e = Math.floor(Math.log10(n) / 3);
    if (e >= SUF.length) return n.toExponential(2).replace('e+', 'e');
    const v = n / Math.pow(1000, e);
    const d = v < 10 ? 2 : v < 100 ? 1 : 0;
    return floorTo(v, d) + SUF[e];
  }

  function time(sec) {
    sec = Math.max(0, Math.floor(sec));
    const d = Math.floor(sec / 86400);
    const h = Math.floor((sec % 86400) / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    if (d) return `${d}d ${h}h`;
    if (h) return `${h}h ${m}m`;
    if (m) return `${m}m ${s}s`;
    return `${s}s`;
  }

  function clock(sec) {
    sec = Math.max(0, Math.ceil(sec));
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  function pct(x) {
    const v = x * 100;
    return (v >= 100 ? num(v) : floorTo(v, v < 10 ? 1 : 0).replace(/\.0$/, '')) + '%';
  }

  return { num, time, clock, pct, setNotation, get notation() { return notation; } };
})();
