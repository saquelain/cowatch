/* The marbles one can collect. Open with this many stars (all songs in all levels, and the songs of the day), or with so many days in a row.
   c: the colours of the three ribbons inside. */
const M = (id, name, need, c, days) => ({ id, name, need, c, days });
export const MARBLES = [
  M('sea', 'Sea Glass', 0, ['#0d3dff', '#ffffff', '#00b56c']),
  M('ember', 'Ember', 4, ['#ff3514', '#ffd27a', '#8a1010']),
  M('lemon', 'Lemon Ice', 10, ['#ffc400', '#ffffff', '#53b9ff']),
  M('violet', 'Violet Hour', 18, ['#6a1cff', '#ffb8f0', '#1b1464']),
  M('mint', 'Peppermint', 28, ['#e3123a', '#ffffff', '#e3123a']),
  M('forest', 'Deep Forest', 40, ['#0b7a40', '#d9f7a8', '#5a3a12']),
  M('night', 'Night Sky', 54, ['#13207a', '#ffe27a', '#3d6bff']),
  M('rose', 'Rose Gold', 70, ['#e0805a', '#ffe3d6', '#a63b5e']),
  M('onyx', 'Onyx', 88, ['#0b0c12', '#f2b01e', '#23252e']),
  M('aurora', 'Aurora', 108, ['#00d8a8', '#b06bff', '#2a7bff']),
  M('spark', 'Spark', 0, ['#ff7a00', '#fff3b0', '#ff2e7e'], 3),
  M('comet', 'Comet', 0, ['#00b7ff', '#ffffff', '#10206a'], 7),
  M('sun', 'Midnight Sun', 0, ['#ff9d00', '#ffe9a0', '#27104f'], 30),
];
export const isOpen = (m, stars, days) => m.days ? days >= m.days : stars >= m.need;
/** The next one that stars will open, or undefined. */
export const nextOf = stars => MARBLES.find(m => !m.days && m.need > stars);
