/* The look of the night: sky from ten in the evening to sunrise, street lamps that light everything you pass, wet asphalt, water, lit windows and glowing lamps. */
import { THREE } from '../../shared/3d/three.js';
import '../../shared/3d/studio.js';
import { END, HOUR, ZONES, clamp, mix, rng } from './road.js';
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), C = c => new THREE.Color(c), V4 = () => new THREE.Vector4();

// ---- light from the nearest street lamps and from your own headlamp, on every metal, paint and leather in the game ----
const LAMPS = 6; export const lampU = Array.from({ length: LAMPS * 2 + 3 }, V4); // per lamp: place and strength, colour and reach; then headlamp place, direction, and up
THREE.ShaderLib.physical.uniforms.uLamps = { value: lampU };
THREE.ShaderChunk.lights_physical_pars_fragment += `\nuniform vec4 uLamps[${LAMPS * 2 + 3}];\n`;
THREE.ShaderChunk.lights_fragment_end += `
#ifdef STANDARD
for ( int i = 0; i < ${LAMPS}; i ++ ) { vec4 q = uLamps[ i * 2 ], c = uLamps[ i * 2 + 1 ]; if ( q.w <= 0. ) continue; vec3 l = q.xyz - geometryPosition; float d = length( l ); if ( d > c.w ) continue; l /= d; float down = dot( l, uLamps[ ${LAMPS * 2 + 2} ].xyz ); directLight.color = c.rgb * q.w * smoothstep( .12, .62, down ) * ( 1. - smoothstep( c.w * .6, c.w, d ) ) / ( d * d * .02 + .35 ); directLight.direction = l; directLight.visible = true; RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight ); }
{ vec4 q = uLamps[ ${LAMPS * 2} ], a = uLamps[ ${LAMPS * 2 + 1} ]; if ( q.w > 0. ) { vec3 l = q.xyz - geometryPosition; float d = length( l ); l /= d; float s = smoothstep( .9, .995, dot( - l, a.xyz ) ); if ( s > 0. ) { directLight.color = vec3( 1., .95, .86 ) * q.w * s / ( 1. + d * d * .0016 ) * smoothstep( .6, 3., d ); directLight.direction = l; RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight ); } } }
#endif`;

// ---- values every shader shares ----
export const U = { uTime: { value: 0 }, uP: { value: V4() }, uTop: { value: C('#000') }, uMid: { value: C('#000') }, uHor: { value: C('#000') }, uGlow: { value: C('#000') }, uSunD: { value: V(0, -0.2, -1) }, uSunC: { value: C('#000') }, uMoon: { value: V(0.42, 0.3, -0.86).normalize() }, uSkyK: { value: V4() }, uAmb: { value: C('#000') }, uAmbLow: { value: C('#000') }, uFogC: { value: C('#000') }, uFogD: { value: 0.003 }, uWet: { value: 1 }, uHead: { value: 1 }, uDay: { value: 0 }, uLit: { value: 1 }, uN: { value: null } };

/** Noise that repeats: r soft clouds, g fine grain, b blotches. */
function noiseTile() {
  const n = 256, d = new Uint8Array(n * n * 4), r = rng(9), grid = m => { const g = Float32Array.from({ length: m * m }, r); return (x, y) => { const fx = x / n * m, fy = y / n * m, i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), q = (p, w) => g[((w + m) % m) * m + (p + m) % m]; return mix(mix(q(i, j), q(i + 1, j), a), mix(q(i, j + 1), q(i + 1, j + 1), a), b); }; }, A = [4, 8, 16, 32, 64].map(grid), B = [10, 24].map(grid), G = [128, 256].map(grid);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4; let f = 0, w = 0; A.forEach((g, k) => { const a = 0.55 ** k; f += g(x, y) * a; w += a; }); d[i] = f / w * 255; d[i + 1] = (G[0](x, y) * 0.4 + G[1](x, y) * 0.6) * 255; d[i + 2] = (B[0](x, y) * 0.65 + B[1](x, y) * 0.35) * 255; d[i + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
U.uN.value = noiseTile();

const COMMON = `
uniform float uTime, uFogD, uWet, uHead, uDay, uLit; uniform vec4 uP, uSkyK; uniform vec3 uTop, uMid, uHor, uGlow, uSunD, uSunC, uMoon, uAmb, uAmbLow, uFogC; uniform sampler2D uN;
float h11( float p ) { p = fract( p * .1031 ); p *= p + 33.33; p *= p + p; return fract( p ); }
float h21( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * .1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
/* uSkyK: skyline, mountains, stars, clouds */
vec3 sky( vec3 d, float detail ) {
  float y = max( d.y, 0. ), sd = max( dot( d, uSunD ), 0. ); vec3 c = mix( uHor, uMid, smoothstep( 0., .2, y ) ); c = mix( c, uTop, smoothstep( .12, .7, y ) );
  float az = atan( d.x, - d.z ); c += uGlow * exp( - y * 9. ) * ( .75 + .25 * sin( az * 2.3 + 1. ) );
  c += uSunC * ( pow( sd, 6. ) * .3 + pow( sd, 60. ) * 1.1 ) * exp( - y * 2.2 ) + uSunC * smoothstep( .99955, .99972, sd ) * 9. * detail;
  vec2 q = d.xz / ( y + .16 ); float n = texture2D( uN, q * .06 + uTime * .0006 ).r, m = texture2D( uN, q * .15 - uTime * .001 ).r, cl = smoothstep( .5, .78, n * .68 + m * .34 ) * uSkyK.w * smoothstep( .0, .12, y );
  float md = max( dot( d, uMoon ), 0. ); vec3 moon = vec3( .72, .8, .95 ) * uSkyK.z;
  if ( detail > 0. ) { vec3 sp = d * 190.; vec3 ip = floor( sp ); float s = h21( ip.xy + ip.z * 17.3 ); vec3 fp = fract( sp ) - .5; c += vec3( .8, .88, 1. ) * uSkyK.z * smoothstep( .988, 1., s ) * smoothstep( .32, .05, length( fp ) ) * ( .5 + .5 * sin( uTime * 3. + s * 900. ) * .4 ) * smoothstep( .05, .3, y ) * ( 1. - cl );
    float disc = smoothstep( .99972, .9998, md ); c = mix( c, moon * ( 1.5 + texture2D( uN, d.xy * 9. ).b ) * 1.1, disc * step( .01, uSkyK.z ) * ( 1. - cl * .8 ) ); }
  c += moon * ( pow( md, 900. ) * .35 + pow( md, 30. ) * .05 ); vec3 lit = mix( uTop * .8 + uGlow * .35, uHor * 1.15 + uSunC * ( .16 + pow( sd, 5. ) * .7 ), clamp( .35 + uDay, 0., 1. ) ) + moon * pow( md, 14. ) * .3; c = mix( c, lit, cl * .8 );
  if ( uSkyK.y > 0. ) { float r = texture2D( uN, vec2( az * .19, .3 ) ).r * .24 + texture2D( uN, vec2( az * .9, .7 ) ).r * .045 - .1, r2 = texture2D( uN, vec2( az * .31 + .4, .8 ) ).r * .19 + texture2D( uN, vec2( az * 1.7, .2 ) ).r * .03 - .065; vec3 rock = mix( uTop * .32, uHor, .16 ); c = mix( c, mix( rock, uHor, .4 ), smoothstep( .002, -.002, d.y - r * uSkyK.y ) ); c = mix( c, rock, smoothstep( .002, -.002, d.y - ( r2 - .02 ) * uSkyK.y ) ); }
  if ( uSkyK.x > 0. ) for ( int l = 0; l < 2; l ++ ) { float L = float( l ), N = mix( 26., 15., L ), a = az * N + L * 7.7, i = floor( a ), f = fract( a ), big = texture2D( uN, vec2( i / N * .16 + .1, .52 + L * .2 ) ).r, h = ( h11( i + L * 50. + 200. ) * .5 + .28 ) * smoothstep( .3, .75, big ) * mix( .17, .12, L ) * uSkyK.x, w = .5 + .5 * h11( i * 1.7 + 9. );
    if ( abs( f - .5 ) < w * .5 && d.y < h && d.y > -.03 ) { vec3 b = mix( uTop * .5, uHor, mix( .42, .2, L ) ) + uGlow * .12 * exp( - y * 22. ); vec2 g = vec2( f * mix( 9., 13., L ), d.y * mix( 330., 250., L ) ), ci = floor( g ), cf = abs( fract( g ) - .5 ); float on = step( mix( .8, .66, h11( i * 3.1 ) ), h21( ci + i * 13. ) ) * step( cf.x, .3 ) * step( cf.y, .3 ); b += mix( vec3( 1., .74, .42 ), vec3( .78, .88, 1. ), step( .7, h21( ci.yx + i ) ) ) * on * .5 * uLit * ( .4 + h21( ci + 3. ) ); c = b; } }
  return c;
}
vec3 fogged( vec3 c, float dist, vec3 dir ) { float f = 1. - exp( - dist * dist * uFogD * uFogD ); vec3 d = normalize( vec3( dir.x, max( dir.y, .015 ), dir.z ) ); float sd = max( dot( d, uSunD ), 0. ); return mix( c, uFogC + uSunC * pow( sd, 6. ) * .16, f ); }
vec3 headlight( float ds, float dx ) { float w = 1.1 + ds * .13, a = exp( - dx * dx / ( w * w ) ) * smoothstep( 2., 9., ds ) / ( 1. + ds * ds * .0011 ); a += exp( - dx * dx / ( w * w * .16 ) - pow( ( ds - 34. ) / 24., 2. ) ) * .5 * step( 0., ds ); return vec3( 1., .95, .85 ) * a * uHead; }
`;
const END_GL = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
const shader = (vs, fs, o = {}) => new THREE.ShaderMaterial({ uniforms: { ...U, ...(o.uniforms || {}) }, vertexShader: vs, fragmentShader: COMMON + fs, defines: o.defines || {}, side: o.side ?? THREE.FrontSide, blending: o.blending ?? THREE.NormalBlending, depthWrite: o.depthWrite ?? true, depthTest: o.depthTest ?? true, premultipliedAlpha: false });

export function makeSky() { const m = new THREE.Mesh(new THREE.SphereGeometry(3000, 40, 24), shader('varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); gl_Position.z = gl_Position.w * .999999; }', `varying vec3 vD; void main() { vec3 d = normalize( vD ); gl_FragColor = vec4( sky( d, 1. ), 1. );${END_GL}}`, { side: THREE.BackSide, depthWrite: false })); m.renderOrder = 8; m.frustumCulled = false; return m; }

/** The ground: asphalt with its lines (ROAD), or the land beside it. aR: s, x, left edge, right edge. aL: lamp gap, height, place from the middle, sides. aLc: lamp colour. */
export const groundMat = road => shader(`
attribute vec4 aR, aL; attribute vec3 aLc, aCol; varying vec4 vR; flat varying vec4 vL; flat varying vec3 vLc; varying vec3 vCol, vW, vN2;
void main() { vR = aR; vL = aL; vLc = aLc; vCol = aCol; vec4 w = modelMatrix * vec4( position, 1. ); vW = w.xyz; vN2 = normal; gl_Position = projectionMatrix * viewMatrix * w; }`, `
varying vec4 vR; flat varying vec4 vL; flat varying vec3 vLc; varying vec3 vCol, vW, vN2;
vec3 pools( float s, float x, float spread ) { if ( vL.w < .5 ) return vec3( 0. ); float k = floor( s / vL.x + .5 ), sum = 0.; for ( int i = -1; i < 2; i ++ ) { float id = k + float( i ), ds = s - id * vL.x; for ( int j = 0; j < 2; j ++ ) { float side = j == 0 ? 1. : -1.; if ( j == 1 && vL.w < 1.5 ) break; if ( vL.w > 2.5 && mod( id + float( j ), 2. ) > .5 ) continue; float dx = x - vL.z * side, r = ( ds * ds + dx * dx ) / ( vL.y * vL.y * spread ); sum += 1. / ( ( 1. + r ) * ( 1. + r ) ); } } return vLc * sum; }
float line( float x, float at, float w ) { float d = abs( x - at ) - w * .5, a = fwidth( x ) * .8; return 1. - smoothstep( - a, a, d ); }
void main() {
  vec3 to = vW - cameraPosition; float dist = length( to ); vec3 d = to / dist, n = normalize( vN2 ); float s = vR.x, x = vR.y; vec2 p = vec2( x, s ); vec3 g1 = texture2D( uN, p * .031 ).rgb, g2 = texture2D( uN, p * .43 ).rgb, g3 = texture2D( uN, p * .0071 ).rgb; vec3 light = pools( s, x, .95 ) * 3.1 + uAmb * ( 1.1 + .7 * n.y ) + uAmbLow * .5 + vec3( .1, .125, .17 ) * uSkyK.z * max( dot( n, uMoon ), 0. ) * 2.2 + uSunC * max( dot( n, uSunD ), 0. ) * .9 * uDay + headlight( s - uP.x, x - uP.y ) * 5.5, col; float wet = 0., gloss = 0.;
#ifdef ROAD
  float lane = abs( fract( x / 3.4 ) - .5 ) * 2.; // 1 on the lines between lanes, 0 in the middle
  col = vec3( .052, .053, .056 ) * ( .72 + g2.g * .55 ) * ( .78 + g1.r * .5 ); col *= 1. - .16 * smoothstep( .35, .5, lane ) * smoothstep( .8, .6, lane ); col = mix( col, col * .62, smoothstep( .62, .66, g3.b ) * .7 );
  float crack = smoothstep( .012, .0, abs( g1.r - .47 ) ) * step( .56, g1.b ); col *= 1. - crack * .5; float aw = fwidth( s ), dash = smoothstep( 0., aw + .04, mod( s, 12. ) ) * ( 1. - smoothstep( 3.2 - aw - .04, 3.2, mod( s, 12. ) ) ); dash = mix( dash, .27, smoothstep( 3., 9., aw ) ); float mark = 0., yel = 0.;
  float edge = max( line( x, vR.z + .12, .16 ), line( x, vR.w - .12, .16 ) ); mark = edge; float li = floor( x / 3.4 + .5 ) * 3.4; if ( abs( li ) > 1. && li < vR.w - 1. && li > vR.z + 1. ) mark = max( mark, line( x, li, .15 ) * dash ); yel = max( line( x, -.17, .13 ), line( x, .17, .13 ) ); float worn = smoothstep( .18, .5, g2.g * .5 + g1.b * .62 ); col = mix( col, vec3( .74, .75, .74 ), mark * worn * .85 ); col = mix( col, vec3( .72, .43, .055 ), yel * worn * .9 );
  float jt = smoothstep( .16, .0, abs( mod( s, 24. ) - 12. ) ) * .35 * step( .5, vCol.r ); col *= 1. - jt; if ( x < vR.z || x > vR.w ) col *= .82;
  wet = uWet * mix( .35, 1., smoothstep( .42, .62, g1.b * .55 + g3.r * .5 ) ); col *= mix( 1., .62, wet ); gloss = wet * ( .55 + g2.g * .5 );
#else
  col = vCol * ( .62 + g2.g * .4 + g1.r * .4 ) * ( .8 + g3.b * .4 ); wet = uWet * vN2.y * .28 * step( .5, 1. - vCol.g * 2. ); gloss = wet;
#endif
  vec3 c = col * light; float fr = pow( 1. - max( - dot( d, n ), 0. ), 5. ); vec3 r = reflect( d, normalize( n + vec3( g2.g - .5, 0., g2.b - .5 ) * .05 ) ); r.y = max( r.y, .01 ); vec3 rs = mix( uHor + uGlow * .8, uMid, smoothstep( 0., .22, r.y ) ) + uSunC * pow( max( dot( r, uSunD ), 0. ), 40. ) * 1.4; c += rs * gloss * ( .04 + .62 * fr ); c += pools( s + ( vR.x - uP.x ) * .0, x, .25 ) * gloss * .035;
  gl_FragColor = vec4( fogged( c, dist, d ), 1. );${END_GL}}`, { defines: road ? { ROAD: 1 } : {} });

export const waterMat = () => shader('varying vec3 vW; void main() { vec4 w = modelMatrix * vec4( position, 1. ); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', `varying vec3 vW; void main() {
  vec3 to = vW - cameraPosition; float dist = length( to ); vec3 d = to / dist; vec2 p = vW.xz; float k = 1. / ( 1. + dist * .013 ); vec2 a = texture2D( uN, p * .021 + uTime * vec2( .006, .01 ) ).rg - .5, b = texture2D( uN, p * .0047 - uTime * vec2( .003, .002 ) ).rb - .5, e = texture2D( uN, p * .11 + uTime * vec2( -.02, .014 ) ).rg - .5; vec3 n = normalize( vec3( ( a.x * .34 + b.x * .4 + e.x * .1 * k ) * k, 1., ( a.y * .34 + b.y * .4 + e.y * .1 * k ) * k ) );
  vec3 r = reflect( d, n ); r.y = abs( r.y ) + .004; float f = .03 + .97 * pow( 1. - max( - dot( d, n ), - d.y * .5 ), 5. ); vec3 c = mix( uTop * .16 + uAmb * .02, sky( normalize( r ), 0. ), clamp( f, 0., 1. ) ); float g = pow( max( dot( r, uSunD ), 0. ), 260. ); c += uSunC * g * 2.2 + vec3( .7, .8, 1. ) * uSkyK.z * pow( max( dot( r, uMoon ), 0. ), 420. ) * 1.1; c += uAmb * smoothstep( .74, .9, texture2D( uN, p * .03 + uTime * .004 ).r + e.x * .3 ) * .5 * exp( - dist * .004 );
  gl_FragColor = vec4( fogged( c, dist * .55, d ), 1. );${END_GL}}`);

/** Buildings: one box each, windows worked out from real metres. iB: seed, style, lit, spare. */
export const facadeMat = () => shader(`attribute vec4 iB; varying vec3 vP, vNo, vW, vS2; flat varying vec4 vB;
void main() { vS2 = vec3( length( instanceMatrix[0].xyz ), length( instanceMatrix[1].xyz ), length( instanceMatrix[2].xyz ) ); vP = position * vS2; vNo = normal; vB = iB; vec4 w = modelMatrix * instanceMatrix * vec4( position, 1. ); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`, `varying vec3 vP, vNo, vW, vS2; flat varying vec4 vB;
void main() {
  vec3 to = vW - cameraPosition; float dist = length( to ); vec3 d = to / dist; float y = vP.y, u = abs( vNo.x ) > .5 ? vP.z : vP.x, wid = abs( vNo.x ) > .5 ? vS2.z : vS2.x; u += wid * .5; float side = dot( vNo, vec3( 1., 3., 7. ) ), seed = vB.x * 91. + side; vec3 stone = mix( vec3( .15, .135, .12 ), vec3( .1, .11, .13 ), h11( vB.x * 57. ) ) * ( .7 + .6 * h11( vB.x * 33. ) ), c;
  if ( abs( vNo.y ) > .5 ) { c = stone * uAmb * .8; gl_FragColor = vec4( fogged( c, dist, d ), 1. ); }
  else {
    float fh = mix( 3.3, 4.1, h11( vB.x * 11. ) ), n = max( 1., floor( wid / ( vB.y < .5 ? 2.9 : vB.y < 1.5 ? 3.6 : 1.65 ) ) ), bw = wid / n, gy = max( 4.6, fh ); bool shop = y < gy && vB.w > .5; float fy = shop ? y / gy : fract( ( y - gy ) / fh ), row = shop ? -1. : floor( ( y - gy ) / fh ), cx = floor( u / bw ), fx = fract( u / bw ); vec2 aw = vec2( fwidth( u ) / bw, fwidth( y ) / fh ); float far = smoothstep( .25, .9, max( aw.x, aw.y ) );
    vec2 lo, hi; if ( shop ) { lo = vec2( .05, .08 ); hi = vec2( .95, .74 ); } else if ( vB.y < .5 ) { lo = vec2( .24, .26 ); hi = vec2( .76, .84 ); } else if ( vB.y < 1.5 ) { lo = vec2( .04, .3 ); hi = vec2( .96, .86 ); } else { lo = vec2( .045, .05 ); hi = vec2( .955, .95 ); }
    vec2 q = vec2( fx, fy ), m = smoothstep( lo - aw, lo + aw, q ) * ( 1. - smoothstep( hi - aw, hi + aw, q ) ); float win = m.x * m.y, room = vB.y > .5 && vB.y < 1.5 ? floor( cx / 3. ) : cx, r = h21( vec2( room + seed * 3., row + seed ) ), fl = h11( row * 3.7 + seed ), on = step( 1. - vB.z * uLit * ( .55 + .9 * fl ), r ); if ( row > vS2.y / fh - 2.3 ) { on = 0.; win *= .3; }
    float inn = 1.; { float lampy = smoothstep( .1, .0, abs( fy - hi.y + .09 ) ), desk = step( fy, lo.y + .1 + .22 * h21( vec2( floor( u * 1.7 ), row + seed ) ) ), man = step( .9, h21( vec2( floor( u * 1.3 ), row * 3. + seed ) ) ) * step( abs( fract( u * 1.3 ) - .5 ), .2 ) * step( fy, .62 ); inn = ( .5 + .5 * fy + lampy * .7 ) * ( 1. - .55 * desk ) * ( 1. - .7 * man ); float mull = min( abs( fract( fx * ( vB.y < 1.5 && vB.y > .5 ? 3. : 2. ) + .5 ) - .5 ), 1. ); inn *= 1. - .75 * smoothstep( .045, .02, mull ); }
    vec3 tint = mix( vec3( 1., .66, .34 ), vec3( .82, .9, 1. ), step( vB.y < .5 ? .86 : .45, h21( vec2( room, row ) + seed * 2. ) ) ); float lvl = .25 + .85 * h21( vec2( row, room ) + seed ), blind = step( fy, .35 + h21( vec2( cx, row ) * 1.3 + seed ) * .9 ); vec3 inside = tint * lvl * mix( .3, .8, blind ) * inn;
    vec3 r3 = reflect( d, vNo ); vec3 glass = mix( uHor, uMid, clamp( r3.y * 3., 0., 1. ) ) * ( .3 + .5 * pow( 1. - abs( dot( d, vNo ) ), 3. ) ); vec3 wall = stone * ( .85 + .3 * texture2D( uN, vec2( u, y ) * .13 ).r ); wall *= 1. - .35 * smoothstep( .06, .0, abs( fract( ( y - gy ) / fh ) - .04 ) ) * step( gy, y );
    vec3 street = vec3( 1., .78, .54 ) * uLit * ( 1.7 * exp( - y * .15 ) + .1 ); c = wall * ( uAmb * 2.2 + street + uSunC * max( dot( vNo, uSunD ), 0. ) * uDay ); vec3 w = mix( glass, inside * .95, on );
    if ( shop ) { float k = h21( vec2( floor( cx / 3. ), seed ) ); vec3 sc = k < .5 ? vec3( 1., .78, .5 ) : k < .68 ? vec3( .7, .86, 1. ) : k < .8 ? vec3( 1., .5, .55 ) : vec3( .6, .95, .8 ); float open = step( h11( floor( cx / 3. ) + seed * 5. ), .3 + .6 * uLit ); float sx = u * 1.4, shelf = step( fract( y * 1.25 ), .62 * h21( vec2( floor( sx * 2. ), floor( y * 1.25 ) + seed ) ) ) * step( .1, fract( sx * 2. ) ) * step( y, 2.1 ) * step( .45, h21( vec2( seed * 3.1, floor( cx / 3. ) + 7. ) ) ), spot = exp( - pow( ( fract( u * .8 ) - .5 ) * 3.4, 2. ) ) * smoothstep( .5, 3.4, y ); vec3 goods = sc * ( .03 + .1 * h21( vec2( floor( sx * 2. ), floor( y * 1.25 ) ) + seed ) ); vec3 room3 = sc * ( .1 + .26 * fy + .62 * spot ); w = mix( glass * .6, mix( room3, goods * ( .4 + .8 * spot ), shelf ), open ); w *= 1. - .85 * step( abs( fract( u / bw * 2. ) - .5 ), .018 ); w += glass * .5; if ( fy > .78 && fy < .95 ) { c = mix( c, sc * .3 * open * ( .5 + .5 * step( .3, h21( vec2( floor( u * 2.6 ), seed ) ) ) ) + .012, step( .12, fract( u / bw / 3. ) ) * .85 ); } }
    c = mix( c, w, win * ( 1. - far ) ); if ( ! shop ) c = mix( c, mix( glass, tint * .38, vB.z * uLit * .6 ) * .5 + c * .5, far * .8 ); gl_FragColor = vec4( fogged( c, dist, d ), 1. );
  }${END_GL}}`);

// ---- lamps you can look into, and what they leave on the wet road ----
/** Glowing points. Each has a streak on the wet road below it. Streaks are drawn straight after the road, so everything that stands on the road covers them. */
export class Glows {
  constructor(scene, max) {
    this.max = max; const q = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(2, 2); q.setAttribute('position', p.attributes.position); q.setIndex(p.index); this.A = new Float32Array(max * 4); this.B = new Float32Array(max * 4); this.a = new THREE.InstancedBufferAttribute(this.A, 4).setUsage(THREE.DynamicDrawUsage); this.b = new THREE.InstancedBufferAttribute(this.B, 4).setUsage(THREE.DynamicDrawUsage); q.setAttribute('iA', this.a); q.setAttribute('iB', this.b); this.g = q;
    const halo = shader(`attribute vec4 iA, iB; varying vec2 vQ; varying vec3 vC; uniform vec3 uFogC; uniform float uFogD; void main() { vQ = position.xy; vec4 v = viewMatrix * vec4( iA.xyz, 1. ); float d = - v.z, k = max( iA.w, d * .0042 ); vC = iB.rgb * min( 1., iA.w * iA.w / ( k * k ) + .35 ) * exp( - d * d * uFogD * uFogD * .22 ) * smoothstep( .5, 3., d ); v.xy += position.xy * k; v.z += .35; gl_Position = projectionMatrix * v; }`, `varying vec2 vQ; varying vec3 vC; void main() { float r = length( vQ ); if ( r > 1. ) discard; float a = exp( - r * r * 46. ) * 1.7 + exp( - r * r * 9. ) * .24 * ( 1. - r ) + pow( 1. - r, 3. ) * .09; gl_FragColor = vec4( vC * a, 1. );\n#include <colorspace_fragment>\n}`, { blending: THREE.AdditiveBlending, depthWrite: false }); halo.transparent = true;
    const streak = shader(`attribute vec4 iA, iB; varying vec2 vQ; varying vec3 vC; uniform float uFogD, uWet; void main() { vQ = position.xy; vec3 m = iA.xyz; float h = iB.w; m.y -= h * 1.5; vec4 v = viewMatrix * vec4( m, 1. ); float d = - v.z, w = max( iA.w * .42, d * .0026 ); vC = iB.rgb * uWet * step( .01, h ) * exp( - d * d * uFogD * uFogD * .4 ) * smoothstep( 2., 14., d ) * .5; v.x += position.x * w; v.y += position.y * ( h * .95 + .5 + d * .012 ); gl_Position = projectionMatrix * v; }`, `varying vec2 vQ; varying vec3 vC; void main() { float a = exp( - vQ.x * vQ.x * 5. ) * ( 1. - vQ.x * vQ.x ) * pow( 1. - abs( vQ.y ), 1.6 ); a *= .62 + .5 * texture2D( uN, vec2( gl_FragCoord.x * .0021, gl_FragCoord.y * .013 ) + uP.x * vec2( .0, .011 ) ).r; gl_FragColor = vec4( vC * a, 1. );\n#include <colorspace_fragment>\n}`, { blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false });
    this.halo = new THREE.Mesh(q, halo); this.streak = new THREE.Mesh(q, streak); this.halo.frustumCulled = this.streak.frustumCulled = false; this.halo.renderOrder = 12; this.streak.renderOrder = -2; scene.add(this.streak, this.halo); this.n = 0; this.still = 0;
  }
  /** Lamps that stay where they are. Call `hold()` after adding them, then add the moving ones every frame after `begin()`. */
  begin(all) { this.n = all ? 0 : this.still; } hold() { this.still = this.n; }
  /** r: size of the halo in metres. h: height above the road, for the streak; 0 leaves the streak out. */
  add(x, y, z, r, cr, cg, cb, h = 0) { if (this.n >= this.max) return; const i = this.n++ * 4, A = this.A, B = this.B; A[i] = x; A[i + 1] = y; A[i + 2] = z; A[i + 3] = r; B[i] = cr; B[i + 1] = cg; B[i + 2] = cb; B[i + 3] = h; }
  end() { this.g.instanceCount = this.n; this.a.needsUpdate = this.b.needsUpdate = true; }
}
/** Soft patches on the road: dark under a vehicle, bright in front of and behind it. */
export class Patches {
  constructor(scene, max) {
    this.max = max; const make = (blend, order) => { const g = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2); g.setAttribute('position', p.attributes.position); g.setIndex(p.index); const A = new Float32Array(max * 4), B = new Float32Array(max * 4), D = new Float32Array(max * 4), a = [A, B, D].map(q => new THREE.InstancedBufferAttribute(q, 4).setUsage(THREE.DynamicDrawUsage)); ['iA', 'iB', 'iC'].forEach((k, i) => g.setAttribute(k, a[i]));
      const m = shader('attribute vec4 iA, iB, iC; varying vec2 vQ; varying vec4 vC; varying float vD; void main() { vQ = position.xz; vC = iC; vec3 f = vec3( sin( iA.w ), iB.z, - cos( iA.w ) ), r = vec3( cos( iA.w ), 0., sin( iA.w ) ); vec3 w = iA.xyz + r * position.x * iB.x - f * position.z * iB.y + vec3( 0., .02, 0. ); vec4 v = viewMatrix * vec4( w, 1. ); vD = length( v.xyz ); v.xyz *= .997; gl_Position = projectionMatrix * v; }', blend === THREE.AdditiveBlending ? `varying vec2 vQ; varying vec4 vC; varying float vD; void main() { float r = length( vQ ); float a = pow( max( 0., 1. - r ), 1.7 ); gl_FragColor = vec4( vC.rgb * a * exp( - vD * vD * uFogD * uFogD ), 1. );\n#include <colorspace_fragment>\n}` : 'varying vec2 vQ; varying vec4 vC; varying float vD; void main() { vec2 q = max( abs( vQ ) - vec2( .55, .72 ), 0. ) / vec2( .45, .28 ); float a = pow( max( 0., 1. - length( q ) ), 1.4 ); gl_FragColor = vec4( 0., 0., 0., a * vC.a ); }', { blending: blend, depthWrite: false }); if (blend === THREE.NormalBlending) { m.blending = THREE.CustomBlending; m.blendSrc = THREE.SrcAlphaFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; } const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; scene.add(o); return { g, A, B, D, a, n: 0, o }; };
    this.dark = make(THREE.NormalBlending, -4); this.light = make(THREE.AdditiveBlending, -3);
  }
  begin() { this.dark.n = this.light.n = 0; }
  put(k, x, y, z, h, w, l, slope, r, g, b, a) { if (k.n >= this.max) return; const i = k.n++ * 4; k.A.set([x, y, z, h], i); k.B.set([w, l, slope, 0], i); k.D.set([r, g, b, a], i); }
  end() { for (const k of [this.dark, this.light]) { k.g.instanceCount = k.n; k.a.forEach(q => { q.needsUpdate = true; }); } }
}

// ---- the hours ----
const SKY = [ // hour, top, middle, horizon, city glow, ambient, ambient from below, sun, day 0..1
  [0, '#070a12', '#11151f', '#262732', '#5c3d2a', '#363d4e', '#3a2d24', '#000000', 0], [2.6, '#05070e', '#0c101a', '#1c2029', '#46332a', '#30374a', '#2a2420', '#000000', 0], [5, '#060a14', '#101a2a', '#1f2d3f', '#1a1a20', '#36455c', '#161b24', '#000000', 0], [6.1, '#0b1626', '#1c324c', '#3a5870', '#151a24', '#4d6480', '#1d2530', '#0a0503', 0.04], [6.9, '#17304f', '#43627f', '#a08d84', '#241a18', '#73879f', '#35343a', '#5a2a18', 0.2], [7.5, '#2b5480', '#7690a8', '#e0a988', '#2a1a10', '#a0aebf', '#55494a', '#c4683a', 0.5], [8, '#4778ab', '#9bb5c6', '#f6cb9c', '#1a0f06', '#c4cad2', '#75655e', '#ffb27a', 0.9],
].map(r => [r[0], ...r.slice(1, 8).map(C), r[8]]);
/** fog, how wet, skyline, mountains, stars, clouds, strength of the city's glow */
const LOOK = { city: [0.0032, 1, 0.9, 0, 0.5, 0.8, 1], high: [0.0026, 1, 1, 0, 0.6, 0.8, 1], tunnel: [0.0042, 0.75, 0.6, 0, 0.5, 0.8, 0.8], bridge: [0.0021, 0.8, 0.8, 0, 1, 0.7, 0.8], port: [0.0038, 1.25, 0.35, 0, 0.1, 1, 1.5], forest: [0.0052, 0.5, 0, 1, 1, 0.45, 0.05], cliff: [0.0027, 0.45, 0, 0.8, 0.7, 0.6, 0.02], coast: [0.0022, 0.35, 0, 0.35, 0.12, 0.9, 0] };
const look = ZONES.map(z => LOOK[z.id]); export const now = { wet: 1, rain: 0, tunnel: 0 };
/** Sets sky, fog and light for the place s. Returns 0 (night) to 1 (day). */
export function setHour(s, scene) {
  const t = clamp(s / HOUR, 0, 8), i = Math.min(SKY.length - 2, SKY.findLastIndex(k => k[0] <= t)), a = SKY[i], b = SKY[i + 1], k = clamp((t - a[0]) / (b[0] - a[0])), z = clamp(Math.floor(t), 0, 7), f = clamp((t - z) * HOUR / 220), P = look[Math.max(0, z - 1)], N = look[z], L = N.map((v, q) => mix(P[q], v, f)); [U.uTop, U.uMid, U.uHor, U.uGlow, U.uAmb, U.uAmbLow, U.uSunC].forEach((u, q) => u.value.copy(a[q + 1]).lerp(b[q + 1], k)); const day = U.uDay.value = mix(a[8], b[8], k);
  U.uGlow.value.multiplyScalar(L[6]); U.uFogD.value = L[0]; U.uWet.value = now.wet = L[1]; U.uSkyK.value.set(L[2], L[3], L[4] * (1 - clamp(day * 2.4)), L[5]); U.uLit.value = clamp(1.05 - t * 0.035 - day * 0.9, 0.1, 1); U.uFogC.value.copy(U.uHor.value).multiplyScalar(0.86).add(_c.copy(U.uGlow.value).multiplyScalar(0.62)); U.uHead.value = 1.15 * (1 - day * 0.75);
  now.rain = clamp((s - 4 * HOUR + 40) / 200) * clamp((5 * HOUR - 60 - s) / 200); const up = clamp((t - 6.75) / 1.3); U.uSunD.value.y = mix(-0.1, 0.115, up); U.uSunD.value.normalize(); if (scene.fog) { scene.fog.color.copy(U.uFogC.value); scene.fog.density = U.uFogD.value; } return day;
}
const _c = C('#000');
/** Where the sun comes up: straight ahead at the end of the road. */
export function aimSun(road) { const h = road.heading(END - 100); U.uSunD.value.set(Math.sin(h + 0.1), 0, -Math.cos(h + 0.1)); U.uMoon.value.set(Math.sin(h + 0.5), 0.36, -Math.cos(h + 0.5)).normalize(); }

/** Light that paint and chrome mirror: the sky plus bright bars, one picture for each kind of place. */
export function makeEnvs(gl) {
  const P = new THREE.PMREMGenerator(gl), out = {}, make = (id, top, low, bars) => { const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(40, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { a: { value: C(top) }, b: { value: C(low) } }, vertexShader: 'varying vec3 p; void main() { p = normalize( position ); gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }', fragmentShader: 'uniform vec3 a, b; varying vec3 p; void main() { vec3 c = mix( b, a, smoothstep( -.02, .6, p.y ) ); c *= mix( .16, 1., smoothstep( -.12, .02, p.y ) ); gl_FragColor = vec4( c, 1. ); }' }))); for (const [x, y, z, w, h, v, c] of bars) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: C(c).multiplyScalar(v), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); } out[id] = P.fromScene(s, 0.012).texture; };
  const row = (c, v) => [-1, 1].flatMap(q => [0, 1, 2, 3].map(i => [q * 13, 11, -20 + i * 13, 5, 2, v, c])), town = [-1, 1].flatMap(q => Array.from({ length: 12 }, (_, i) => [q * (15 + i % 3), 1 + (i * 7 % 9), -26 + i * 5, 1.6, 1.1 + i % 3, 1.4 + (i % 4), ['#ffb870', '#ffd9a8', '#9cc4ff', '#ff6a5a'][i % 4]]));
  make('city', '#141c38', '#3c2c2a', [...row('#ffd6a0', 13), ...town]); make('tunnel', '#5a4c38', '#4a3f30', [[-4, 9, 0, 1.4, 44, 11, '#ffe9c6'], [4, 9, 0, 1.4, 44, 11, '#ffe9c6']]); make('port', '#1a1a26', '#4a2c18', [...row('#ff9a44', 11), ...town.slice(0, 8)]); make('dark', '#1c2a48', '#121a2c', [[12, 14, -22, 6, 6, 7, '#b9cdf2'], [0, 1, -30, 50, 5, 0.6, '#31456a']]); make('dawn', '#4a70a4', '#e8a884', [[4, 3, -34, 36, 8, 3.4, '#ffb48a'], [2, 2, -33, 7, 5, 9, '#ffd2a4']]); P.dispose(); return out;
}
export const envOf = (s, day) => { const z = ZONES[clamp(Math.floor((s + 6) / HOUR), 0, 7)].id; return day > 0.3 ? 'dawn' : { city: 'city', high: 'city', tunnel: 'tunnel', bridge: 'city', port: 'port', forest: 'dark', cliff: 'dark', coast: 'dawn' }[z]; };
export { THREE };
