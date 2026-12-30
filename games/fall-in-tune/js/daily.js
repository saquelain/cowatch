/* The song of the day: another short old tune every day, the same for everybody, by the player's own calendar.
   Written like js/songs.js: [midi, how many units until the next note, instrument if it is not the song's own]. All are older than any copyright. */
const D = (id, name, by, kind, unit, notes) => ({ id: 'd-' + id, name, by, kind, unit, notes, day: true });
/** These come one after the other, all year round. */
export const TUNES = [
  D('lamb', 'Mary Had a Little Lamb', 'American nursery song', 'glass', .24, [[64, 2], [62, 2], [60, 2], [62, 2], [64, 2], [64, 2], [64, 4], [62, 2], [62, 2], [62, 4]]),
  D('canon', 'Canon in D', 'Pachelbel', 'crystal', .3, [[78, 2], [76, 2], [74, 2], [73, 2], [71, 2], [69, 2], [71, 2], [73, 2]]),
  D('yankee', 'Yankee Doodle', 'American folk song', 'xylo', .22, [[60, 2], [60, 2], [62, 2], [64, 2], [60, 2], [64, 2], [62, 4], [60, 2], [60, 2], [62, 2], [64, 2], [60, 4], [59, 4]]),
  D('danube', 'The Blue Danube', 'Johann Strauss', 'glass', .2, [[60, 2], [60, 2], [64, 2], [67, 2], [67, 2], [79, 2, 'crystal'], [79, 4, 'crystal'], [76, 2, 'crystal'], [76, 4, 'crystal']]),
  D('bridge', 'London Bridge', 'English nursery song', 'bell', .22, [[67, 3], [69, 1], [67, 2], [65, 2], [64, 2], [65, 2], [67, 4], [62, 2], [64, 2], [65, 4]]),
  D('largo', 'New World Symphony', 'Dvořák', 'tongue', .25, [[64, 3], [67, 1], [67, 4], [64, 3], [62, 1], [60, 4], [62, 2], [64, 2], [67, 3], [64, 1], [62, 4]]),
  D('saints', 'When the Saints Go Marching In', 'American spiritual', 'bell', .22, [[60, 2], [64, 2], [65, 2], [67, 6], [60, 2], [64, 2], [65, 2], [67, 6]]),
  D('minuet', 'Minuet in G', 'Petzold', 'crystal', .24, [[74, 2], [67, 1], [69, 1], [71, 1], [72, 1], [74, 2], [67, 2], [67, 2]]),
  D('row', 'Row, Row, Row Your Boat', 'American nursery song', 'xylo', .23, [[60, 3], [60, 3], [60, 2], [62, 1], [64, 3], [64, 2], [62, 1], [64, 2], [65, 1], [67, 4]]),
  D('donna', 'La donna è mobile', 'Verdi', 'glass', .22, [[76, 2], [76, 2], [76, 2], [79, 3], [77, 1], [74, 3], [74, 2], [74, 2], [74, 2], [77, 3], [76, 1], [72, 4]]),
  D('clair', 'Au clair de la lune', 'French folk song', 'tongue', .24, [[60, 2], [60, 2], [60, 2], [62, 2], [64, 4], [62, 4], [60, 2], [64, 2], [62, 2], [62, 2], [60, 4]]),
  D('surprise', 'Surprise Symphony', 'Haydn', 'crystal', .24, [[65, 2], [65, 2], [69, 2], [69, 2], [72, 2], [72, 2], [69, 4], [70, 2], [70, 2], [67, 2], [67, 2], [64, 2], [64, 2], [60, 4, 'drum']]),
  D('susanna', 'Oh! Susanna', 'Stephen Foster', 'xylo', .24, [[60, 1], [62, 1], [64, 2], [67, 2], [67, 3], [69, 1], [67, 2], [64, 2], [60, 3], [62, 1], [64, 2], [64, 2], [62, 2], [60, 2], [62, 4]]),
  D('bride', 'Bridal March', 'Wagner', 'bell', .22, [[60, 4], [65, 3], [65, 1], [65, 6], [60, 4], [67, 3], [64, 1], [65, 6]]),
  D('mcdonald', 'Old MacDonald', 'American folk song', 'glass', .23, [[65, 2], [65, 2], [65, 2], [60, 2], [62, 2], [62, 2], [60, 4], [69, 2], [69, 2], [67, 2], [67, 2], [65, 4]]),
  D('morning', 'Morning Mood', 'Grieg', 'crystal', .32, [[79, 1], [76, 1], [74, 1], [72, 1], [74, 1], [76, 1], [79, 1], [76, 1], [74, 1], [72, 3]]),
  D('cucaracha', 'La Cucaracha', 'Mexican folk song', 'xylo', .25, [[60, 1], [60, 1], [60, 1], [65, 3], [69, 2], [60, 1], [60, 1], [60, 1], [65, 3], [69, 4]]),
  D('funeral', 'Funeral March', 'Chopin', 'tongue', .22, [[60, 4], [60, 3], [60, 1], [60, 4], [63, 3], [62, 1], [62, 3], [60, 1], [60, 3], [59, 1], [60, 4]]),
  D('avignon', 'Sur le pont d’Avignon', 'French folk song', 'bell', .25, [[65, 1], [65, 1], [65, 2], [67, 1], [67, 1], [67, 2], [69, 1], [70, 1], [72, 1], [65, 1], [64, 1], [65, 1], [67, 1], [60, 3]]),
  D('grace', 'Amazing Grace', 'American hymn', 'glass', .22, [[60, 2], [65, 4], [69, 1], [65, 1], [69, 4], [67, 2], [65, 4], [62, 2], [60, 4]]),
  D('sugar', 'Dance of the Sugar Plum Fairy', 'Tchaikovsky', 'crystal', .25, [[79, 1], [76, 1], [79, 2], [78, 2], [75, 2], [76, 2], [74, 1], [74, 1], [74, 2], [73, 1], [73, 1], [73, 2], [72, 1], [72, 1], [72, 3]]),
  D('oldman', 'This Old Man', 'English nursery song', 'xylo', .22, [[67, 2], [64, 2], [67, 4], [67, 2], [64, 2], [67, 4], [69, 2], [67, 2], [65, 2], [64, 2], [62, 2], [64, 2], [65, 4]]),
  D('clementine', 'Oh My Darling, Clementine', 'American folk song', 'bell', .25, [[65, 1], [65, 1], [65, 2], [60, 2], [69, 1], [69, 1], [69, 2], [65, 2], [65, 1], [69, 1], [72, 3], [72, 1], [70, 1], [69, 1], [67, 4]]),
  D('messiah', 'Hallelujah Chorus', 'Handel', 'glass', .24, [[72, 3], [67, 1], [69, 2], [67, 4], [72, 3], [67, 1], [69, 2], [67, 4]]),
  D('buns', 'Hot Cross Buns', 'English nursery song', 'tongue', .31, [[64, 2], [62, 2], [60, 4], [64, 2], [62, 2], [60, 4], [60, 1], [60, 1], [60, 1], [60, 1], [62, 1], [62, 1], [62, 1], [62, 1], [64, 2], [62, 2], [60, 4]]),
  D('scarborough', 'Scarborough Fair', 'English folk song', 'crystal', .22, [[62, 4], [62, 2], [69, 4], [69, 2], [64, 3], [65, 1], [64, 2], [62, 6]]),
  D('alouette', 'Alouette', 'French-Canadian folk song', 'xylo', .25, [[65, 3], [67, 1], [69, 2], [69, 2], [67, 1], [65, 1], [67, 1], [69, 1], [65, 2], [60, 4]]),
  D('auralee', 'Aura Lee', 'George R. Poulton', 'tongue', .24, [[60, 2], [65, 2], [64, 2], [65, 2], [67, 2], [62, 2], [67, 4], [65, 2], [64, 2], [62, 2], [64, 2], [65, 4]]),
  D('birthday', 'Happy Birthday', 'Patty and Mildred J. Hill', 'glass', .25, [[60, 1], [60, 1], [62, 2], [60, 2], [65, 2], [64, 4], [60, 1], [60, 1], [62, 2], [60, 2], [67, 2], [65, 4]]),
  D('camptown', 'Camptown Races', 'Stephen Foster', 'bell', .22, [[67, 2], [67, 2], [64, 2], [67, 2], [69, 2], [67, 2], [64, 4], [64, 3], [62, 5], [64, 3], [62, 4]]),
  D('weasel', 'Pop Goes the Weasel', 'English nursery song', 'xylo', .24, [[60, 2], [60, 1], [62, 2], [62, 1], [64, 1], [67, 1], [64, 1], [60, 3], [60, 2], [60, 1], [62, 2], [62, 1], [64, 3], [60, 4, 'drum']]),
];
/** And these only on their own days: month-day. */
export const FEASTS = {
  '12-21': D('deck', 'Deck the Halls', 'Welsh carol', 'bell', .23, [[67, 3], [65, 1], [64, 2], [62, 2], [60, 2], [62, 2], [64, 2], [60, 2], [62, 1], [64, 1], [65, 1], [62, 1], [64, 3], [62, 1], [60, 2], [59, 2], [60, 4]]),
  '12-22': D('tannenbaum', 'O Christmas Tree', 'German folk song', 'tongue', .22, [[60, 2], [65, 3], [65, 1], [65, 4], [67, 4], [69, 3], [69, 1], [69, 6]]),
  '12-23': D('wish', 'We Wish You a Merry Christmas', 'English carol', 'xylo', .25, [[60, 2], [65, 2], [65, 1], [67, 1], [65, 1], [64, 1], [62, 2], [62, 2], [62, 2], [67, 2], [67, 1], [69, 1], [67, 1], [65, 1], [64, 2], [60, 4]]),
  '12-24': D('silent', 'Silent Night', 'Franz Xaver Gruber', 'crystal', .22, [[67, 3], [69, 1], [67, 2], [64, 6], [67, 3], [69, 1], [67, 2], [64, 6]]),
  '12-25': D('joy', 'Joy to the World', 'Lowell Mason', 'bell', .22, [[72, 4], [71, 3], [69, 1], [67, 6], [65, 2], [64, 4], [62, 4], [60, 4]]),
  '12-31': D('auld', 'Auld Lang Syne', 'Scottish folk song', 'glass', .22, [[60, 2], [65, 3], [65, 1], [65, 2], [69, 2], [67, 3], [65, 1], [67, 2], [69, 2], [65, 3], [65, 1], [69, 2], [72, 2], [74, 6]]),
};
/** Days are counted from 1970 by the player's own calendar, so that a day changes at their midnight. */
export const dayOf = (t = new Date()) => Math.round(Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) / 864e5);
export const dateOf = n => new Date(n * 864e5); // read it with the UTC functions
export const tuneOf = n => { const s = FEASTS[dateOf(n).toISOString().slice(5, 10)] || TUNES[n % TUNES.length]; return { ...s, wall: n % 4, n }; };
/** Days in a row with the song done, up to today; today may still be open. */
export const streak = (done, today = dayOf()) => { let n = done(today) ? 1 : 0; for (let d = today - 1; done(d); d--) n++; return n; };
