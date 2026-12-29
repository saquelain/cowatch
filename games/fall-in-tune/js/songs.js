/* The songs: all older than any copyright. notes: [midi, how many units until the next note, instrument if it is not the song's own] */
const S = (id, name, by, kind, unit, wall, notes, extra) => ({ id, name, by, kind, unit, wall, notes, ...extra });
export const SONGS = [
  S('twinkle', 'Twinkle, Twinkle', 'French folk song', 'glass', .25, 0, [[60, 2], [60, 2], [67, 2], [67, 2], [69, 2], [69, 2], [67, 4]]),
  S('jacques', 'Frère Jacques', 'French folk song', 'xylo', .23, 0, [[60, 2], [62, 2], [64, 2], [60, 2], [60, 2], [62, 2], [64, 2], [60, 2]]),
  S('jingle', 'Jingle Bells', 'J. L. Pierpont', 'crystal', .22, 0, [[64, 2], [64, 2], [64, 4], [64, 2], [64, 2], [64, 4], [64, 2], [67, 2], [60, 3], [62, 1], [64, 4]]),
  S('ode', 'Ode to Joy', 'Beethoven', 'bell', .22, 1, [[64, 2], [64, 2], [65, 2], [67, 2], [67, 2], [65, 2], [64, 2], [62, 2], [60, 2], [60, 2], [62, 2], [64, 2], [64, 3], [62, 1], [62, 4]]),
  S('lullaby', 'Lullaby', 'Brahms', 'tongue', .23, 1, [[64, 1], [64, 1], [67, 3], [64, 1], [64, 1], [67, 3], [64, 1], [67, 1], [72, 2], [71, 2], [69, 2], [69, 1], [67, 3]]),
  S('fifth', 'Symphony No. 5', 'Beethoven', 'glass', .24, 1, [[67, 1], [67, 1], [67, 1], [63, 4], [65, 1, 'drum'], [65, 1, 'drum'], [65, 1, 'drum'], [62, 4]]),
  S('swan', 'Swan Lake', 'Tchaikovsky', 'crystal', .25, 2, [[76, 4], [69, 1], [71, 1], [72, 1], [74, 1], [76, 3], [72, 1], [76, 3], [72, 1], [76, 3], [69, 1], [72, 1], [69, 1], [65, 1], [72, 1], [69, 4]]),
  S('elise', 'Für Elise', 'Beethoven', 'glass', .27, 2, [[76, 1], [75, 1], [76, 1], [75, 1], [76, 1], [71, 1], [74, 1], [72, 1], [69, 3], [60, 1], [64, 1], [69, 1], [71, 3]]),
  S('king', 'In the Hall of the Mountain King', 'Grieg', 'xylo', .24, 2, [[59, 1], [61, 1], [62, 1], [64, 1], [66, 1], [62, 1], [66, 2, 'drum'], [65, 1], [61, 1], [65, 2, 'drum'], [64, 1], [60, 1], [64, 2, 'drum']]),
  S('cancan', 'Can-Can', 'Offenbach', 'bell', .22, 3, [[60, 2], [62, 1], [65, 1], [64, 1], [62, 1], [67, 2], [67, 2], [67, 1], [69, 1], [64, 1], [65, 1], [62, 2], [62, 2]]),
  S('nacht', 'A Little Night Music', 'Mozart', 'tongue', .22, 3, [[67, 3], [62, 1], [67, 3], [62, 1], [67, 1], [62, 1], [67, 1], [71, 1], [74, 4]]),
  S('march', 'Turkish March', 'Mozart', 'xylo', .25, 3, [[71, 1], [69, 1], [68, 1], [69, 1], [72, 4], [74, 1], [72, 1], [71, 1], [72, 1], [76, 4], [77, 1], [76, 1], [75, 1], [76, 1], [83, 1], [81, 1], [80, 1], [81, 1], [84, 4]]),
];
export const KINDS = { glass: 'Glass tube', xylo: 'Xylophone bar', bell: 'Bell plate', drum: 'Drum pad', tongue: 'Tongue drum', crystal: 'Crystal bar' };
export const noteName = m => ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'B♭', 'B'][m % 12];
