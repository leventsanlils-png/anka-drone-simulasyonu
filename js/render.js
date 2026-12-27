// Üç boyutlu sahne: arenalar, seyirciler, drone'lar, kameralar
import * as T from '../vendor/three.module.min.js';
import { F, ROLES } from './sim.js';

export const TEAM = [{ n: 'Mavi', c: '#2f9bff', d: '#0b3f78' }, { n: 'Kırmızı', c: '#ff2a3c', d: '#7a0a16' }];
/* sky:[üst,alt] floor zemin out:dış zemin tree:[tip,renk] */
export const ARENAS = {
  anka: { n: 'Anka Arena', i: 'Kapalı salon, kulüp renkleri', sky: ['#12060a', '#3a0d14'], floor: '#3f5570', out: '#1a0c10', line: '#ff7a1a', hall: 1 },
  inegol: { n: 'İnegöl Meydanı', i: 'Saat Kulesi ve Uludağ manzarası', sky: ['#2b78c8', '#dcebf5'], floor: '#3d5a78', out: '#8d8371', line: '#ffffff', tree: ['leaf', '#3f8a3a'], n1: 14, tower: 1, mount: 1 },
  yilbasi: { n: 'Yılbaşı Gecesi', i: 'Kar, ışıklar ve şapkalı dronlar', sky: ['#0d1530', '#4a4f78'], floor: '#51606a', out: '#dfe6ee', line: '#ffd36a', tree: ['pine', '#2f5a48'], n1: 22, snow: 1, xmas: 1, mount: 1 },
  uludag: { n: 'Uludağ Kış', i: 'Karların üstünde maç', sky: ['#6f93b8', '#e8eef4'], floor: '#527ba6', out: '#eef3f7', line: '#ffffff', tree: ['pine', '#5d7f78'], n1: 26, snow: 1, mount: 1 },
  ilkbahar: { n: 'İlkbahar', i: 'Çiçekli çayırda antrenman', sky: ['#4fa8e6', '#e6f6d8'], floor: '#23805c', out: '#6fae4a', line: '#ffffff', tree: ['leaf', '#79b84a'], n1: 22, flower: 1 },
  yaz: { n: 'Yaz', i: 'Açık havada uçuş', sky: ['#1f8fe0', '#cdeefc'], floor: '#1b8a6b', out: '#7da34e', line: '#ffffff', tree: ['leaf', '#3c9a3c'], n1: 16, mount: 1 },
  sonbahar: { n: 'Sonbahar', i: 'Dökülen yapraklar', sky: ['#7e8fa3', '#f6c58a'], floor: '#6b5a4e', out: '#a3713a', line: '#ffe0b0', tree: ['leaf', '#d2691e'], n1: 24, leaf: 1 },
  yagmur: { n: 'Yağmurlu Hava', i: 'Yağmur altında mücadele', sky: ['#2a3340', '#69757f'], floor: '#2f4450', out: '#3f5a42', line: '#bfe3ff', tree: ['leaf', '#2f5a3a'], n1: 20, rain: 1 },
  uzay: { n: 'Uzay İstasyonu', i: 'Dünyanın ötesinde maç', sky: ['#000004', '#0a0a24'], floor: '#2a2a40', out: '#14141f', line: '#b08cff', star: 1, earth: 1, hall: 1 },
  ay: { n: 'Ay Üssü', i: 'Kraterlerin arasında', sky: ['#000000', '#07070b'], floor: '#4a4a52', out: '#8b8b8f', line: '#ffffff', star: 1, earth: 2, moon: 1 }
};

const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(4711);
const canvas = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };
const lam = (c, o) => new T.MeshLambertMaterial({ color: c, ...o });
const std = (c, o) => new T.MeshStandardMaterial({ color: c, roughness: .55, metalness: .1, ...o });
// Tekrarlanan doğal zemin dokusu: çim, kar, kum, regolit
const ground = (base, kind) => { const t = canvas(512, 512, (c, w, h) => {
  c.fillStyle = base; c.fillRect(0, 0, w, h); const dot = (n, col, a, r0, r1) => { c.fillStyle = col; for (let i = 0; i < n; i++) { c.globalAlpha = a * Math.random(); const r = r0 + Math.random() * (r1 - r0), x = Math.random() * w, y = Math.random() * h; for (const dx of [0, -w, w]) for (const dy of [0, -h, h]) if (x + dx > -r && x + dx < w + r && y + dy > -r && y + dy < h + r) { c.beginPath(); c.arc(x + dx, y + dy, r, 0, 7); c.fill(); } } };
  dot(70, '#000', .1, 20, 70); dot(70, '#fff', .1, 20, 70);
  if (kind === 'grass') for (let i = 0; i < 9000; i++) { c.globalAlpha = .16 + Math.random() * .2; c.strokeStyle = Math.random() < .5 ? '#0d2a08' : '#d4f08a'; c.lineWidth = 1; const x = Math.random() * w, y = Math.random() * h; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.random() * 4 - 2, y - 3 - Math.random() * 5); c.stroke(); }
  else { dot(2600, '#000', kind === 'snow' ? .09 : .3, .6, 2); dot(2600, '#fff', .3, .6, 2); } c.globalAlpha = 1; }); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(60, 60); t.anisotropy = 4; return t; };
// Ufuk: bulut, uzak ağaçlar ve tepeler tek panoramada
const pano = a => canvas(2048, 512, (c, w, h) => {
  const g = c.createLinearGradient(0, 0, 0, h * .8); g.addColorStop(0, a.sky[0]); g.addColorStop(1, a.sky[1]); c.fillStyle = g; c.fillRect(0, 0, w, h); if (a.star) return;
  c.filter = 'blur(9px)'; for (let i = 0; i < 46; i++) { const x = Math.random() * w, y = 60 + Math.random() * 200; c.fillStyle = a.rain ? '#4a545e' : '#fff'; c.globalAlpha = .1 + Math.random() * .16; for (let k = 0; k < 6; k++) { c.beginPath(); c.ellipse(x + (Math.random() - .5) * 150, y + (Math.random() - .5) * 22, 40 + Math.random() * 60, 9 + Math.random() * 16, 0, 0, 7); c.fill(); } }
  c.globalAlpha = 1; c.filter = 'blur(3px)'; const far = new T.Color(a.sky[1]), tc = new T.Color(a.tree ? a.tree[1] : '#555'); for (let L = 0; L < 3; L++) { const col = tc.clone().lerp(far, .72 - L * .25); for (let x = -20; x < w + 20; x += 9) { const y = h * (.76 + L * .035) - Math.sin(x * .0092 + L * 2) * 16 - Math.random() * 14; c.fillStyle = '#' + col.clone().offsetHSL(0, 0, (Math.random() - .5) * .07).getHexString(); c.beginPath(); if (a.tree?.[0] === 'pine') { c.moveTo(x - 11, h); c.lineTo(x - 9, y + 26); c.lineTo(x, y - 14); c.lineTo(x + 9, y + 26); c.lineTo(x + 11, h); } else c.ellipse(x, y + 16, 15, 24, 0, 0, 7); c.fill(); c.fillRect(x - 6, y + 14, 14, h); } } c.filter = 'none'; });
const leafTex = pine => canvas(128, 128, (c, w, h) => { c.clearRect(0, 0, w, h); if (pine) { c.translate(64, 122); for (let i = 0; i < 26; i++) { const y = -i * 4.4, l = 50 * (1 - i / 30); c.lineWidth = 3; for (const q of [-1, 1]) { c.strokeStyle = i % 3 ? '#a9b7ae' : '#f4f8fa'; c.beginPath(); c.moveTo(0, y); c.lineTo(q * l, y + 13 - Math.random() * 7); c.stroke(); } } } else for (let i = 0; i < 46; i++) { const x = 64 + (Math.random() + Math.random() - 1) * 56, y = 64 + (Math.random() + Math.random() - 1) * 56, v = 150 + Math.random() * 105 | 0; c.save(); c.translate(x, y); c.rotate(Math.random() * 7); c.fillStyle = `rgb(${v},${v},${v})`; c.beginPath(); c.ellipse(0, 0, 11, 5.5, 0, 0, 7); c.fill(); c.restore(); } });
const bas = (c, o) => new T.MeshBasicMaterial({ color: c, ...o });

function merge(list) {            // [geometri, matris] → tek geometri
  const P = [], N = [], I = []; let b = 0;
  for (const [g, m] of list) {
    const q = g.clone().applyMatrix4(m), p = q.attributes.position, n = q.attributes.normal;
    P.push(...p.array); N.push(...n.array); if (q.index) for (const i of q.index.array) I.push(i + b); else for (let i = 0; i < p.count; i++) I.push(i + b); b += p.count;
  }
  const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); o.setIndex(I); return o;
}
const M = (x, y, z, sx = 1, sy = sx, sz = sx, q = new T.Quaternion()) => new T.Matrix4().compose(new T.Vector3(x, y, z), q, new T.Vector3(sx, sy, sz));

function cageGeo(r) {             // koruyucu kafes: kesik ikosahedron, 60 köşe 90 kenar
  const ico = new T.IcosahedronGeometry(1, 0).attributes.position, V = [];
  for (let i = 0; i < ico.count; i++) { const v = new T.Vector3().fromBufferAttribute(ico, i); if (!V.some(w => w.distanceTo(v) < .01)) V.push(v); }
  let e0 = 9; for (const a of V) for (const b of V) if (a !== b) e0 = Math.min(e0, a.distanceTo(b));
  const Q = []; for (const a of V) for (const b of V) if (a !== b && a.distanceTo(b) < e0 * 1.01) Q.push(a.clone().lerp(b, 1 / 3).normalize().multiplyScalar(r));
  let l = 9; for (let i = 1; i < Q.length; i++) l = Math.min(l, Q[0].distanceTo(Q[i]));
  const cyl = new T.CylinderGeometry(1, 1, 1, 7, 1, true), up = new T.Vector3(0, 1, 0), dark = [], tint = [], ball = new T.IcosahedronGeometry(1, 1);
  for (let i = 0; i < Q.length; i++) for (let j = i + 1; j < Q.length; j++) {
    const L = Q[i].distanceTo(Q[j]); if (L > l * 1.25) continue; const m = Q[i].clone().add(Q[j]).multiplyScalar(.5), q = new T.Quaternion().setFromUnitVectors(up, Q[j].clone().sub(Q[i]).normalize());
    dark.push([cyl, M(m.x * .965, m.y * .965, m.z * .965, .0135, L * .985, .0135, q)]); tint.push([cyl, M(m.x * 1.02, m.y * 1.02, m.z * 1.02, .0118, L * .86, .0118, q)]);
  }
  for (const v of Q) dark.push([ball, M(v.x * .97, v.y * .97, v.z * .97, .0165)]);
  return [merge(dark), merge(tint)];
}
function bodyGeo() {               // gövde, pil, kollar, motorlar, pervane koruyucuları
  const b = new T.BoxGeometry(1, 1, 1), c = new T.CylinderGeometry(1, 1, 1, 14), ring = new T.TorusGeometry(.056, .0045, 6, 26).rotateX(Math.PI / 2), l = [[b, M(0, 0, 0, .15, .03, .075)], [b, M(0, .03, 0, .095, .034, .056)], [b, M(-.01, -.03, 0, .1, .03, .045)], [c, M(.078, .008, 0, .016, .02, .016)]];
  for (const a of [1, 3, 5, 7]) { const q = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), a * Math.PI / 4), x = Math.cos(a * Math.PI / 4), z = -Math.sin(a * Math.PI / 4); l.push([b, M(x * .055, 0, z * .055, .115, .013, .02, q)], [c, M(x * .108, .012, z * .108, .016, .036, .016)], [ring, M(x * .108, .03, z * .108)]); }
  return merge(l);
}
function hatGeos() {               // ucu yana düşen yılbaşı şapkası
  const g = new T.CylinderGeometry(.004, .15, .3, 20, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = (p.getY(i) + .15) / .3, k = t * t; p.setX(i, p.getX(i) + k * .15); p.setY(i, .15 + t * .26 - k * k * .12 + Math.sin(t * 11) * .006); } g.computeVertexNormals();
  return [g, new T.TorusGeometry(.148, .034, 10, 26).rotateX(Math.PI / 2).translate(0, .15, 0), new T.IcosahedronGeometry(.042, 2).translate(.155, .285, 0)];
}

export class World {
  constructor(cv, q = 'orta') {
    this.cv = cv; this.q = q;
    this.r = new T.WebGLRenderer({ canvas: cv, antialias: q !== 'dusuk', powerPreference: 'high-performance' });
    this.r.setPixelRatio(Math.min(devicePixelRatio || 1, q === 'yuksek' ? 2 : q === 'orta' ? 1.5 : 1));
    const hi = this.hi = q !== 'dusuk'; this.r.toneMapping = T.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.12; this.r.shadowMap.enabled = hi; this.r.shadowMap.type = T.PCFSoftShadowMap;
    this.s = new T.Scene(); this.cam = new T.PerspectiveCamera(62, 1, .05, 400); this.cam.position.set(0, 9, 14);
    this.dyn = new T.Group(); this.arena = new T.Group(); this.task = new T.Group(); this.s.add(this.arena, this.dyn, this.task);
    const [cd, ct] = cageGeo(F.R), hg3 = hatGeos(), blade = merge([[new T.BoxGeometry(.1, .003, .013), M(0, 0, 0)], [new T.BoxGeometry(.013, .003, .1), M(0, 0, 0)]]); this.geo = { cd, ct, body: bodyGeo(), blade, h0: hg3[0], h1: hg3[1], h2: hg3[2], prop: new T.CircleGeometry(.052, 18), led: new T.SphereGeometry(.024, 12, 8), sh: new T.CircleGeometry(.2, 20) };
    if (hi) { const e = new T.Scene(); e.add(new T.Mesh(new T.SphereGeometry(20, 16, 12), new T.MeshBasicMaterial({ color: '#454b58', side: T.BackSide }))); for (const [x, y, z, w] of [[0, 14, 0, 14], [12, 7, 4, 6], [-11, 8, -6, 6]]) { const m = new T.Mesh(new T.BoxGeometry(w, .3, w), new T.MeshBasicMaterial({ color: new T.Color(6, 6, 6) })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); } const pg = new T.PMREMGenerator(this.r); this.s.environment = pg.fromScene(e, .04).texture; pg.dispose(); }
    this.pool = []; this.parts = []; this.cheer = 0; this.t = 0; this.shake = 0; this.cy = 0; this.look = new T.Vector3(); this.orbit = 0; this.pitch = 0;
    this.logo = new T.TextureLoader().load('img/logo.webp', () => this.drawBoard?.()); this.logo.colorSpace = T.SRGBColorSpace;
    this.setArena('anka'); this.resize();
  }
  /** yavaş bilgisayarda gölge ve çözünürlüğü kıs */
  lighten() { this.hi = false; this.r.shadowMap.enabled = false; this.s.traverse(o => { if (o.isLight) o.castShadow = false; if (o.material) o.material.needsUpdate = true; }); this.r.setPixelRatio(.8); this.w = 0; this.resize(); }
  resize() { const w = this.cv.clientWidth || innerWidth, h = this.cv.clientHeight || innerHeight; if (w === this.w && h === this.h) return; this.w = w; this.h = h; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.fov = w < h ? 78 : 62; this.cam.updateProjectionMatrix(); }
  clear(g) { g.traverse(o => { if (o.geometry && !Object.values(this.geo).includes(o.geometry)) o.geometry.dispose(); if (o.material && o.material.map !== this.logo) { o.material.map?.dispose(); o.material.dispose(); } }); g.clear(); }

  setArena(id) {
    const a = ARENAS[id] || ARENAS.anka; if (this.aid === id) return; this.aid = id; this.clear(this.arena); const G = this.arena, add = (g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); G.add(o); return o; };
    const { L, W, H, GX, GY, RC, RT } = F;
    const kind = a.snow ? 'snow' : a.tree && !a.tower ? 'grass' : 'stone';
    this.s.background = new T.Color(a.sky[0]); this.s.fog = a.star || a.hall ? null : new T.Fog(a.sky[1], 45, 170);
    if (!a.hall || a.star) { const pt = pano(a); add(new T.CylinderGeometry(110, 110, 80, 48, 1, true), new T.MeshBasicMaterial({ map: pt, side: T.BackSide, fog: false }), 0, 21); }
    G.add(new T.HemisphereLight('#ffffff', a.out, a.star ? 1.5 : 1.9)); const sun = new T.DirectionalLight(a.leaf || a.tower ? '#ffe2b8' : '#fff6ea', a.rain ? 1.3 : a.star ? 2 : 2.5); sun.position.set(6, 15, 8); G.add(sun);
    if (this.hi) { sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const c = sun.shadow.camera; c.left = -14; c.right = 14; c.top = 11; c.bottom = -11; c.near = 2; c.far = 34; sun.shadow.bias = -.0006; sun.shadow.normalBias = .02; }
    add(new T.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ map: ground(a.out, kind) }), 0, -.06);
    // saha
    const ft = canvas(2048, 1024, (c, w, h) => { c.scale(2, 2); w /= 2; h /= 2;
      c.fillStyle = a.floor; c.fillRect(0, 0, w, h); for (let i = 0; i < 26000; i++) { c.globalAlpha = Math.random() * .09; c.fillStyle = i % 2 ? '#fff' : '#000'; c.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5); } const vg = c.createRadialGradient(w / 2, h / 2, 60, w / 2, h / 2, w * .62); vg.addColorStop(0, 'rgba(255,255,255,.13)'); vg.addColorStop(1, 'rgba(0,0,0,.26)'); c.globalAlpha = 1; c.fillStyle = vg; c.fillRect(0, 0, w, h);
      for (const [x0, col] of [[0, TEAM[0].c], [w / 2, TEAM[1].c]]) { c.globalAlpha = .13; c.fillStyle = col; c.fillRect(x0, 0, w / 2, h); }
      c.globalAlpha = .14; c.strokeStyle = '#fff'; c.lineWidth = 1.5; for (let i = 1; i < 20; i++) { c.beginPath(); c.moveTo(i * w / 20, 0); c.lineTo(i * w / 20, h); c.stroke(); } for (let i = 1; i < 10; i++) { c.beginPath(); c.moveTo(0, i * h / 10); c.lineTo(w, i * h / 10); c.stroke(); }
      c.globalAlpha = 1; c.lineWidth = 6; c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w / 2, h); c.stroke(); c.beginPath(); c.arc(w / 2, h / 2, 92, 0, 7); c.stroke();
      for (const g of [0, 1]) { c.strokeStyle = TEAM[g].c; c.lineWidth = 7; c.beginPath(); c.arc(g ? w * .925 : w * .075, h / 2, 60, 0, 7); c.stroke(); }
      c.strokeStyle = a.line; c.lineWidth = 9; c.strokeRect(4, 4, w - 8, h - 8);
    }); ft.anisotropy = 8;
    add(new T.PlaneGeometry(2 * L, 2 * W).rotateX(-Math.PI / 2), std('#fff', { map: ft, roughness: a.rain ? .22 : a.hall ? .42 : .7, metalness: 0, envMapIntensity: a.rain ? .9 : .5 })).receiveShadow = true;
    { const m = std(a.snow ? '#e9eef3' : '#15171d', { roughness: .8 }), e = bas(a.line); for (const z of [-1, 1]) { add(new T.BoxGeometry(2 * L + .7, .16, .3), m, 0, .06, z * (W + .2)); add(new T.BoxGeometry(2 * L, .02, .05), e, 0, .15, z * (W + .1)); } for (const x of [-1, 1]) { add(new T.BoxGeometry(.3, .16, 2 * W + .7), m, x * (L + .2), .06); add(new T.BoxGeometry(.05, .02, 2 * W), e, x * (L + .1), .15); } }
    const lg = add(new T.PlaneGeometry(2.3, 2.3).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: this.logo, transparent: true, opacity: .8, depthWrite: false, toneMapped: false }), 0, .012); lg.renderOrder = 1;
    // güvenlik ağı + direkler
    const net = (w, h) => { const t = canvas(64, 64, c => { c.clearRect(0, 0, 64, 64); c.strokeStyle = 'rgba(210,220,235,.75)'; c.lineWidth = 2.5; c.strokeRect(0, 0, 64, 64); }); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(w * 2, h * 2); return new T.MeshBasicMaterial({ map: t, transparent: true, opacity: a.hall ? .3 : .22, color: a.snow || a.tree ? '#2b3440' : '#9fb0c8', side: T.DoubleSide, depthWrite: false }); };
    for (const z of [-W, W]) add(new T.PlaneGeometry(2 * L, H), net(2 * L, H), 0, H / 2, z);
    for (const x of [-L, L]) add(new T.PlaneGeometry(2 * W, H).rotateY(Math.PI / 2), net(2 * W, H), x, H / 2);
    const pm = std('#aab3c0', { roughness: .4, metalness: .35 }), box = (x, y, z, w, h, d, m = pm) => add(new T.BoxGeometry(w, h, d), m, x, y, z);
    for (const x of [-L, L]) for (const z of [-W, W]) box(x, H / 2, z, .1, H, .1);
    for (const z of [-W, W]) box(0, H, z, 2 * L, .1, .1); for (const x of [-L, L]) box(x, H, 0, .1, .1, 2 * W);
    // kaleler
    this.rings = [0, 1].map(g => { const x = g ? GX : -GX; const o = add(new T.TorusGeometry(RC, RT * 1.15, 20, 72).rotateY(Math.PI / 2), std(TEAM[g].c, { emissive: TEAM[g].c, emissiveIntensity: .75, roughness: .4 }), x, GY); o.castShadow = true; box(x, (H + GY + RC) / 2, 0, .06, H - GY - RC, .06); box(x, H, 0, .1, .1, 2 * W); return o; });
    this.stands(a); this.board(G); this.props(a, add, box); this.weather(a);
  }
  stands(a) {
    const G = this.arena, low = this.q === 'dusuk', cols = ['#c81e2e', '#f2f2f2', '#1b1b1f', '#ff7a1a', '#ffc23a', '#2f6fd0', '#7a8594', '#d9a066'];
    const seat = lam('#8a1020'), step = lam(a.snow ? '#7a8594' : '#4a5364'), pos = [[], [], [], []];
    const rows = low ? 3 : 5, per = low ? 1.1 : .72;
    const mk = (len, cx, cz, ry) => {
      const g = new T.Group(); g.position.set(cx, 0, cz); g.rotation.y = ry; G.add(g);
      for (let r = 0; r < rows; r++) {
        const s = new T.Mesh(new T.BoxGeometry(len, .5 + r * .5, .9), step); s.position.set(0, (.5 + r * .5) / 2, r * .9); g.add(s);
        const c = new T.Mesh(new T.BoxGeometry(len, .1, .4), seat); c.position.set(0, .55 + r * .5 + .16, r * .9 + .1); g.add(c);
        for (let x = -len / 2 + .4; x < len / 2; x += per) if (rnd() < .86 && Math.abs(x) > .5) { const v = new T.Vector3(x + rnd() * .15, .95 + r * .5, r * .9).applyEuler(new T.Euler(0, ry, 0)); pos[(rnd() * 4) | 0].push([cx + v.x, v.y, cz + v.z]); }
      }
    };
    mk(19, 0, F.W + 1.6, 0); mk(19, 0, -F.W - 1.6, Math.PI); if (!low) { mk(8, F.L + 2, 0, Math.PI / 2); mk(8, -F.L - 2, 0, -Math.PI / 2); }
    const arm = new T.CapsuleGeometry(.05, .26, 2, 5), leg = new T.BoxGeometry(.3, .16, .34), bg = merge([[new T.CapsuleGeometry(.155, .26, 3, 9), M(0, 0, 0, 1, 1, .8)], [arm, M(.2, .02, 0, 1, 1, 1, new T.Quaternion().setFromEuler(new T.Euler(0, 0, .28)))], [arm, M(-.2, .02, 0, 1, 1, 1, new T.Quaternion().setFromEuler(new T.Euler(0, 0, -.28)))]]), hair = new T.SphereGeometry(.135, 10, 6, 0, 6.3, 0, 1.75), hairs = ['#1c1512', '#3b2417', '#0f0f12', '#6b4425', '#c81e2e', '#f2f2f2'], hg = new T.SphereGeometry(.125, 10, 8), skin = ['#f0c8a0', '#d9a77c', '#a8744f'], c = new T.Color(), m = new T.Matrix4();
    this.fans = pos.map((P, k) => {
      const g = new T.Group(), b = new T.InstancedMesh(bg, lam('#fff'), P.length), h = new T.InstancedMesh(hg, lam('#fff'), P.length), k1 = new T.InstancedMesh(hair, lam('#fff'), P.length), k2 = low ? null : new T.InstancedMesh(leg, lam('#1e2430'), P.length);
      P.forEach((p, i) => { m.setPosition(p[0], p[1], p[2]); b.setMatrixAt(i, m); b.setColorAt(i, c.set(cols[(rnd() * cols.length) | 0])); m.setPosition(p[0], p[1] + .4, p[2]); h.setMatrixAt(i, m); h.setColorAt(i, c.set(skin[(rnd() * 3) | 0])); m.setPosition(p[0], p[1] + .425, p[2]); k1.setMatrixAt(i, m); k1.setColorAt(i, c.set(a.xmas && i % 3 === 0 ? '#c81e2e' : hairs[(rnd() * hairs.length) | 0])); if (k2) { m.setPosition(p[0], p[1] - .24, p[2]); k2.setMatrixAt(i, m); } });
      g.add(b, h, k1); if (k2) g.add(k2); g.userData.k = k; G.add(g); return g;
    });
    // hakemler
    for (const x of [-6, 6]) { const g = new T.Group(); const b = new T.Mesh(new T.CapsuleGeometry(.2, .75, 3, 8), new T.MeshLambertMaterial({ map: canvas(64, 8, q => { for (let i = 0; i < 8; i++) { q.fillStyle = i % 2 ? '#111' : '#fff'; q.fillRect(i * 8, 0, 8, 8); } }) })); b.position.y = .85; const h = new T.Mesh(hg, lam('#d9a77c')); h.position.y = 1.55; const f = new T.Mesh(new T.PlaneGeometry(.35, .28), bas('#ffc21a', { side: T.DoubleSide })); f.position.set(.45, 1.35, 0); g.add(b, h, f); g.position.set(x, 0, F.W + .7); G.add(g); }
    // kulüp bayrakları
    for (const x of [-7.5, -3.5, 3.5, 7.5]) for (const z of [-1, 1]) { const p = new T.Mesh(new T.CylinderGeometry(.03, .03, 2.4, 6), lam('#c9ced6')); p.position.set(x, 4.2, z * (F.W + 6)); const f = new T.Mesh(new T.PlaneGeometry(1.1, 1.1), new T.MeshBasicMaterial({ map: this.logo, transparent: true, side: T.DoubleSide })); f.position.set(x + .6, 4.9, z * (F.W + 6)); if (z > 0) f.rotation.y = Math.PI; G.add(p, f); }
  }
  board(G) {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 420; const c = cv.getContext('2d'), tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; this.info = this.info || { g: [0, 0], s: [0, 0], c: '3:00', n: ['MAVİ', 'KIRMIZI'], m: '' };
    this.boards = [-1, 1].map(z => { const q = new T.Group(); G.add(q); const b = new T.Mesh(new T.PlaneGeometry(6.4, 2.6), new T.MeshBasicMaterial({ map: tex })); b.position.set(0, 5.6, z * (F.W + 6.3)); if (z > 0) b.rotation.y = Math.PI; const k = new T.Mesh(new T.BoxGeometry(6.7, 2.9, .2), lam('#15161b')); k.position.set(0, 5.6, z * (F.W + 6.45)); q.add(k, b); q.userData.z = z; return q; });
    this.drawBoard = () => {
      const i = this.info; c.fillStyle = '#0c0d12'; c.fillRect(0, 0, 1024, 420); c.fillStyle = TEAM[0].d; c.fillRect(0, 0, 330, 420); c.fillStyle = TEAM[1].d; c.fillRect(694, 0, 330, 420);
      if (this.logo.image) c.drawImage(this.logo.image, 412, 8, 200, 200);
      c.textAlign = 'center'; c.fillStyle = '#fff'; c.font = '700 44px "Barlow Condensed",sans-serif'; c.fillText(i.n[0].slice(0, 15), 165, 70, 300); c.fillText(i.n[1].slice(0, 15), 859, 70, 300);
      c.font = '800 220px "Barlow Condensed",sans-serif'; c.fillText(i.g[0], 165, 280); c.fillText(i.g[1], 859, 280); c.font = '700 40px "Barlow Condensed",sans-serif'; c.fillText('Set ' + i.s[0], 165, 370); c.fillText('Set ' + i.s[1], 859, 370);
      c.fillStyle = '#ffc23a'; c.font = '800 110px "Barlow Condensed",sans-serif'; c.fillText(i.c, 512, 310); c.fillStyle = '#fff'; c.font = '600 32px "Barlow Condensed",sans-serif'; c.fillText(i.m, 512, 375, 350); tex.needsUpdate = true;
    }; this.drawBoard();
  }
  setInfo(i) { const k = JSON.stringify(i); if (k !== this.ik) { this.ik = k; this.info = i; this.drawBoard(); } }
  props(a, add, box) {
    const inst = (g, m, P) => { const o = new T.InstancedMesh(g, m, P.length); P.forEach((p, i) => o.setMatrixAt(i, M(...p))); this.arena.add(o); return o; }, spot = (r0, r1) => { const t = rnd() * 6.283, r = r0 + rnd() * (r1 - r0); return [Math.cos(t) * r * 1.25, Math.sin(t) * r]; };
    if (a.hall) { const w = lam(a.star ? '#1d1f33' : '#2a1016', { side: T.BackSide, transparent: !!a.star, opacity: a.star ? .35 : 1 }); add(new T.CylinderGeometry(27, 27, 13, 20, 1, true), w, 0, 6.4); for (let i = -2; i <= 2; i++) for (const z of [-9, 9]) box(i * 4, 9.5, z, 2.6, .12, .4, bas(a.star ? '#cdbcff' : '#ffe9cf')); if (!a.star) add(new T.CircleGeometry(27, 20).rotateX(Math.PI / 2), lam('#1a0a0e'), 0, 12.8); }
    if (a.tree) { const P = Array.from({ length: a.n1 }, () => [...spot(16, 34), .8 + rnd() * .8]); inst(new T.CylinderGeometry(.16, .24, 2, 6), lam('#5b4030'), P.map(([x, z, s]) => [x, s, z, s])); const pine = a.tree[0] === 'pine', per = this.hi ? (pine ? 46 : 120) : (pine ? 22 : 40), N = P.length * per, mt = new T.MeshLambertMaterial({ map: leafTex(pine), alphaTest: .45, side: T.DoubleSide, color: '#fff' }), o = new T.InstancedMesh(new T.PlaneGeometry(1, 1), mt, N), base = new T.Color(pine ? '#c7d6cd' : a.tree[1]), c = new T.Color(), q = new T.Quaternion(), e = new T.Euler(); let n = 0;
      for (const [x, z, s] of P) for (let k = 0; k < per; k++) { let px, py, pz, w; if (pine) { const t = k / per, R = (1 - t) * 1.55 + .12, A = k * 2.4; px = Math.cos(A) * R * .55; pz = Math.sin(A) * R * .55; py = 1 + t * 4.2; w = 1.15 * (1.15 - t * .75); e.set(1.15, -A + Math.PI / 2, 0, 'YXZ'); c.copy(base).multiplyScalar(.62 + rnd() * .5); } else { const u = rnd() * 2 - 1, A = rnd() * 6.283, rr = Math.cbrt(.25 + rnd() * .75), f = Math.sqrt(1 - u * u); px = Math.cos(A) * f * rr * 1.75; pz = Math.sin(A) * f * rr * 1.75; py = 3.4 + u * rr * 1.35; w = .85 + rnd() * .5; e.set(rnd() * 3, rnd() * 6, rnd() * 3); c.copy(base).offsetHSL((rnd() - .5) * .05, 0, (u * .5 + rnd() - .1) * .16); } o.setMatrixAt(n, M(x + px * s, py * s, z + pz * s, w * s, w * s, w * s, q.setFromEuler(e))); o.setColorAt(n++, c); } this.arena.add(o); }
    if (a.mount) for (let i = 0; i < 11; i++) { const t = i / 11 * 6.283, h = 14 + rnd() * 14, x = Math.cos(t) * 88, z = Math.sin(t) * 88; add(new T.ConeGeometry(24, h, 7), lam(new T.Color('#5c7590').lerp(new T.Color(a.sky[1]), .45)), x, h / 2 - 2, z); add(new T.ConeGeometry(24 * .36, h * .36, 7), lam('#f2f6fa'), x, h * .82 - 1.9, z); }
    if (a.tower) { const s = lam('#d6b074'); box(0, 4.5, -19, 3, 9, 3, s); box(0, 9.2, -19, 3.5, .4, 3.5, lam('#b98f55')); box(0, 10.4, -19, 2.6, 2, 2.6, s); box(0, 11.6, -19, 3.1, .35, 3.1, lam('#b98f55')); const f = canvas(128, 128, c => { c.fillStyle = '#fff'; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill(); c.strokeStyle = '#222'; c.lineWidth = 5; c.stroke(); for (let i = 0; i < 12; i++) { const q = i * .5236; c.beginPath(); c.moveTo(64 + Math.cos(q) * 48, 64 + Math.sin(q) * 48); c.lineTo(64 + Math.cos(q) * 56, 64 + Math.sin(q) * 56); c.stroke(); } c.lineWidth = 7; c.beginPath(); c.moveTo(64, 64); c.lineTo(38, 44); c.moveTo(64, 64); c.lineTo(96, 40); c.stroke(); }); add(new T.CircleGeometry(1.1, 28), new T.MeshBasicMaterial({ map: f }), 0, 7.6, -17.48);
      for (const x of [-13, -8.5, 8.5, 13]) { box(x, 2.2, -19, 4, 4.4, 4, lam('#f3ece0')); box(x, 4.7, -19, 4.7, .3, 4.7, lam('#7b3b24')); for (const u of [-1.2, 0, 1.2]) box(x + u, 2.9, -16.98, .55, .9, .05, lam('#5a3a26')); } }
    if (a.flower) inst(new T.SphereGeometry(.12, 6, 5), bas('#ffd9ee'), Array.from({ length: 260 }, () => { const [x, z] = spot(12, 30); return [x, .1, z]; }));
    if (a.xmas) { const c = ['#c81e2e', '#1f7a4a', '#d9a22e', '#2f6fd0']; for (let i = 0; i < 16; i++) { const x = (i < 8 ? -1 : 1) * (F.L + .8), z = -4 + (i % 8) * 1.1; box(x, .25, z, .5, .5, .5, lam(c[i % 4])); box(x, .26, z, .52, .52, .1, lam('#fff2d0')); } inst(new T.SphereGeometry(.07, 6, 5), bas('#ffd36a'), Array.from({ length: 80 }, (_, i) => [-10 + (i % 40) * .513, 6 - Math.abs(Math.sin(i * .5236)) * .5, i < 40 ? -5 : 5])); }
    if (a.star) { const p = new Float32Array(2400); for (let i = 0; i < 800; i++) { const u = rnd() * 2 - 1, t = rnd() * 6.283, s = Math.sqrt(1 - u * u); p.set([Math.cos(t) * s * 180, Math.abs(u) * 180, Math.sin(t) * s * 180], i * 3); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); this.arena.add(new T.Points(g, new T.PointsMaterial({ color: '#fff', size: 1.6, sizeAttenuation: false }))); }
    if (a.earth) { const t = canvas(512, 256, (c, w, h) => { c.fillStyle = '#1d5fae'; c.fillRect(0, 0, w, h); c.fillStyle = '#3f8f4a'; for (let i = 0; i < 26; i++) { c.beginPath(); c.ellipse(rnd() * w, 40 + rnd() * 170, 15 + rnd() * 45, 8 + rnd() * 26, rnd() * 3, 0, 7); c.fill(); } c.fillStyle = 'rgba(255,255,255,.55)'; for (let i = 0; i < 40; i++) { c.beginPath(); c.ellipse(rnd() * w, rnd() * h, 20 + rnd() * 50, 3 + rnd() * 7, 0, 0, 7); c.fill(); } c.fillRect(0, 0, w, 14); c.fillRect(0, h - 14, w, 14); }); this.earth = add(new T.SphereGeometry(a.earth === 1 ? 42 : 14, 36, 24), new T.MeshLambertMaterial({ map: t, emissive: '#0a2038' }), a.earth === 1 ? 62 : 70, a.earth === 1 ? 14 : 44, -85); } else this.earth = null;
    if (a.moon) { inst(new T.TorusGeometry(1.6, .35, 6, 18).rotateX(Math.PI / 2), lam('#77777c'), Array.from({ length: 34 }, () => { const [x, z] = spot(18, 55), s = .5 + rnd() * 2; return [x, 0, z, s, s * .6, s]; })); for (const x of [-15, 15]) add(new T.SphereGeometry(3.4, 20, 12, 0, 6.3, 0, 1.6), lam('#d6d9e0'), x, 0, -18); }
  }
  weather(a) {
    this.wx = null; const k = a.snow ? 'snow' : a.rain ? 'rain' : a.leaf ? 'leaf' : null; if (!k) return; const n = this.q === 'dusuk' ? 250 : k === 'leaf' ? 160 : 900, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) p.set([(rnd() - .5) * 46, rnd() * 14, (rnd() - .5) * 36], i * 3);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); const o = new T.Points(g, new T.PointsMaterial({ color: k === 'snow' ? '#fff' : k === 'rain' ? '#a9d4f5' : '#e07a22', size: k === 'rain' ? .06 : k === 'leaf' ? .16 : .09, transparent: true, opacity: .85 })); o.frustumCulled = false; this.arena.add(o); this.wx = { k, p, g, v: k === 'rain' ? 13 : k === 'leaf' ? .9 : 1.5 };
  }
  label(txt, bg) { return canvas(256, 64, (c, w, h) => { c.fillStyle = bg; c.beginPath(); c.roundRect(4, 8, w - 8, h - 16, 6); c.fill(); c.fillStyle = '#fff'; c.font = '700 32px "Barlow Condensed",sans-serif'; c.textAlign = 'center'; c.fillText(txt, w / 2, 43, w - 28); }); }
  mkDrone() {
    const g = new T.Group(), inn = new T.Group(); g.add(inn); const mat = std('#fff', { emissiveIntensity: .55, roughness: .35 }), G = this.geo;
    const dk = this.dkM ||= std('#24272f', { roughness: .4, metalness: .3 }), bm = this.bdM ||= std('#5b6472', { roughness: .35, metalness: .45 }), cage = new T.Mesh(G.cd, dk), cage2 = new T.Mesh(G.ct, mat), body = new T.Mesh(G.body, bm), led = new T.Mesh(G.led, bas('#fff', { toneMapped: false })), led2 = new T.Mesh(G.led, bas('#fff', { toneMapped: false })); led.position.set(.096, .008, 0); led2.position.set(-.085, .02, 0); cage.castShadow = cage2.castShadow = body.castShadow = this.hi;
    const pm = this.prM ||= bas('#cfe0f5', { transparent: true, opacity: .2, side: T.DoubleSide, depthWrite: false }), blm = this.blM ||= std('#e9eef6', { roughness: .4 }), props = [1, 3, 5, 7].map(a => { const p = new T.Group(), d = new T.Mesh(G.prop, pm), b = new T.Mesh(G.blade, blm); d.rotation.x = -Math.PI / 2; p.add(d, b); p.position.set(Math.cos(a * .7854) * .108, .034, Math.sin(a * .7854) * .108); return p; });
    const glow = new T.Sprite(new T.SpriteMaterial({ map: this.glT ||= canvas(64, 64, c => { const q = c.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,.95)'); q.addColorStop(.3, 'rgba(255,255,255,.35)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; c.fillRect(0, 0, 64, 64); }), blending: T.AdditiveBlending, transparent: true, depthWrite: false })); glow.scale.setScalar(.3); inn.add(cage, cage2, body, led, led2, glow, ...props);
    const mk = new T.Group(), ball = new T.Mesh(new T.SphereGeometry(.05, 14, 10), std('#ffc21a', { emissive: '#ffb000', emissiveIntensity: .6 })), cone = new T.Mesh(new T.ConeGeometry(.085, .15, 18), std('#ffe34a', { emissive: '#ffd21a', emissiveIntensity: .6 })); ball.position.y = .26; cone.position.y = .4; cone.rotation.x = Math.PI; mk.add(ball, cone); g.add(mk);
    const hat = new T.Group(), rd = this.htM ||= std('#a80f1f', { roughness: .95 }), wh = this.hwM ||= std('#fbf7f0', { roughness: 1 }); for (const [q, m] of [[G.h0, rd], [G.h1, wh], [G.h2, wh]]) { const h = new T.Mesh(q, m); h.castShadow = this.hi; hat.add(h); } g.add(hat);
    const sp = new T.Sprite(new T.SpriteMaterial({ transparent: true, depthTest: false })); sp.scale.set(.5, .125, 1); sp.renderOrder = 9; g.add(sp);
    const sh = new T.Mesh(this.geo.sh, bas('#000', { transparent: true, opacity: .35, depthWrite: false })); sh.rotation.x = -Math.PI / 2; const me = new T.Mesh(new T.RingGeometry(.26, .31, 32), bas('#ffe34a', { transparent: true, opacity: .9, depthWrite: false })); me.rotation.x = -Math.PI / 2; this.dyn.add(g, sh, me);
    const o = { g, inn, mat, led, led2, mk, hat, sp, sh, me, props, glow, key: '', px: 0, pz: 0, tx: 0, tz: 0, fa: 0 }; this.pool.push(o); return o;
  }
  /** v: [{id,team,striker,name,me,led,x,y,z,vx,vy,vz,yaw,flip,tb,back,out,hl}] */
  sync(v, dt) {
    for (let i = 0; i < Math.max(v.length, this.pool.length); i++) {
      const d = v[i], o = this.pool[i] || this.mkDrone(), on = !!d && !d.out; o.g.visible = o.sh.visible = on; o.me.visible = on && !!d.me; if (!on) continue;
      const lb = d.me ? 'SEN' : d.name ? `${d.name} - ${d.striker ? 'Golcü' : ROLES[d.role] || ''}` : '', key = d.team + d.led + d.striker + lb + this.aid + !!d.cage;
      if (o.key !== key) { o.key = key; const c = d.cage || TEAM[d.team].c; o.mat.color.set(c); o.mat.emissive.set(c); o.led.material.color.set(d.led || '#fff'); o.led2.material.color.set(d.led || '#fff'); o.glow.material.color.set(d.led || '#fff'); o.mk.visible = !!d.striker; o.hat.visible = !!ARENAS[this.aid]?.xmas; o.sp.material.map?.dispose(); o.sp.material.map = this.label(lb, d.me ? '#e0561a' : TEAM[d.team].d); o.sp.material.needsUpdate = true; o.sp.position.y = d.striker ? (o.hat.visible ? .8 : .64) : o.hat.visible ? .58 : .42; }
      o.g.position.set(d.x, d.y, d.z); o.mat.emissiveIntensity = d.hl ? 1.2 + Math.sin(this.t * 9) * .7 : d.back ? .1 + .5 * (Math.sin(this.t * 12) > 0) : .5;
      const c = Math.cos(d.yaw), s = Math.sin(d.yaw), ax = (d.vx - o.px) / Math.max(dt, .008), az = (d.vz - o.pz) / Math.max(dt, .008); o.px = d.vx; o.pz = d.vz;
      const f = d.vx * c + d.vz * s, r = -d.vx * s + d.vz * c, k = Math.min(1, dt * 9), F1 = ax * c + az * s, R1 = -ax * s + az * c;
      o.tx += (Math.max(-.7, Math.min(.7, f * .06 + F1 * .025)) - o.tx) * k; o.tz += (Math.max(-.7, Math.min(.7, r * .06 + R1 * .025)) - o.tz) * k;
      const fl = d.flip ? (1 - d.flip / .6) * Math.PI * 2 : 0; o.inn.rotation.set(0, 0, 0); o.inn.rotateY(-d.yaw); o.inn.rotateZ(-o.tx - fl); o.inn.rotateX(o.tz);
      o.mk.rotation.y = this.t * 2; o.mk.position.y = o.hat.visible ? .17 : 0; o.hat.rotation.set(o.tz * .6, -d.yaw + 2.4, 0); o.props.forEach((p, k) => p.rotation.y = this.t * (k % 2 ? 41 : -41)); o.sh.visible = on && !this.hi; o.sp.visible = !(this.view === 'fpv' && d.me); if (d.me) o.g.visible = this.view !== 'fpv';
      o.sh.position.set(d.x, .02, d.z); o.sh.material.opacity = .42 * (1 - d.y / 8); o.me.position.set(d.x, .025, d.z);
      if (d.tb && Math.random() < .6) this.spark(d.x, d.y, d.z, d.led === '#ffffff' ? '#ff9a2a' : d.led, 1, .5);
    }
  }
  spark(x, y, z, c, n = 14, sp = 3) { if (!this.sg) { this.sg = new T.SphereGeometry(.035, 5, 4); } for (let i = 0; i < n && this.parts.length < 160; i++) { const m = new T.Mesh(this.sg, bas(c, { transparent: true })); m.position.set(x, y, z); this.dyn.add(m); this.parts.push({ m, l: .7, v: [(Math.random() - .5) * sp, (Math.random() - .3) * sp, (Math.random() - .5) * sp] }); } }
  goalFx(t) { const x = t === 0 ? F.GX : -F.GX; this.spark(x, F.GY, 0, TEAM[t].c, 40, 7); this.spark(x, F.GY, 0, '#ffc23a', 30, 6); this.cheer = 3; this.flash = [1 - t, 1.6]; }
  /** kamera: takip | fpv | pilot | tv | ust */
  camera(mode, d, dt) {
    this.view = mode; const C = this.cam, k = 1 - Math.exp(-dt * 7), P = this.want ||= new T.Vector3(), Lk = this.lk ||= new T.Vector3();
    if (!d && (mode === 'takip' || mode === 'fpv')) mode = 'tv';
    if (mode === 'takip') {
      const dy = ((d.yaw + this.orbit - this.cy + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; this.cy += dy * (1 - Math.exp(-dt * 6)); const c = Math.cos(this.cy), s = Math.sin(this.cy), D = 1.95;
      P.set(Math.max(-F.L + .15, Math.min(F.L - .15, d.x - c * D)), Math.max(.4, Math.min(F.H - .2, d.y + .62 + this.pitch)), Math.max(-F.W + .15, Math.min(F.W - .15, d.z - s * D))); Lk.set(d.x + c * 1.5, d.y + .15, d.z + s * 1.5);
    } else if (mode === 'fpv') { const c = Math.cos(d.yaw), s = Math.sin(d.yaw); C.position.set(d.x + c * .05, d.y + .04, d.z + s * .05); C.lookAt(d.x + c * 5, d.y - .1 + this.pitch, d.z + s * 5); return; }
    else if (mode === 'pilot') { P.set(d ? d.x * .25 : 0, 2.1, F.W + .45); Lk.set(d ? d.x * .75 : 0, d ? d.y * .7 + .8 : 2, d ? d.z * .5 : 0); }
    else if (mode === 'ust') { P.set(0, 13.5 * Math.max(1, 1.5 / C.aspect), 8); Lk.set(0, .6, .4); }
    else { const t = this.t * .06, w = Math.max(1, 1.2 / C.aspect); P.set(Math.sin(t) * 12.5 * w, 6 + Math.sin(t * 1.7) * .8, Math.cos(t) * 11 * w); Lk.set(d ? d.x * .3 : 0, 2.4, 0); }
    if (this.snap) { C.position.copy(P); this.look.copy(Lk); this.snap = 0; } else { C.position.lerp(P, mode === 'takip' ? 1 - Math.exp(-dt * 12) : k); this.look.lerp(Lk, mode === 'takip' ? 1 - Math.exp(-dt * 14) : k); }
    C.lookAt(this.look); if (this.shake > .01) { C.position.x += (Math.random() - .5) * this.shake * .12; C.position.y += (Math.random() - .5) * this.shake * .12; this.shake *= Math.exp(-dt * 8); }
  }
  /* akademi nesneleri */
  taskClear() { this.clear(this.task); }
  taskAdd(kind, o) {
    let m; const c = o.c || '#ffc23a';
    if (kind === 'ring') { const seg = { kare: 4, ucgen: 3 }[o.shape] || 40; m = new T.Mesh(new T.TorusGeometry(o.r + .05, .05, 10, seg).rotateY(Math.PI / 2), new T.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: .7 })); if (o.n) { const s = new T.Sprite(new T.SpriteMaterial({ map: this.label(String(o.n), '#7a0f1c') })); s.scale.set(.9, .22, 1); s.position.y = o.r + .4; m.add(s); } m.rotation.y = -(o.yaw || 0); }
    if (kind === 'zone') { m = new T.Group(); const a = new T.Mesh(new T.RingGeometry(o.r - .06, o.r, 48).rotateX(-Math.PI / 2), bas(c, { side: T.DoubleSide })), b = new T.Mesh(new T.CylinderGeometry(o.r, o.r, o.h || 1, 40, 1, true), bas(c, { transparent: true, opacity: .13, side: T.DoubleSide, depthWrite: false })); b.position.y = 0; a.position.y = -(o.h || 1) / 2; const a2 = a.clone(); a2.position.y *= -1; m.add(a, b, a2); }
    if (kind === 'pad') { m = new T.Mesh(new T.CircleGeometry(o.r, 40).rotateX(-Math.PI / 2), bas(c, { transparent: true, opacity: .55 })); }
    if (kind === 'pillar') { m = new T.Mesh(new T.CylinderGeometry(o.r, o.r, F.H, 20), new T.MeshLambertMaterial({ map: (() => { const t = canvas(8, 64, q => { for (let i = 0; i < 4; i++) { q.fillStyle = i % 2 ? '#ffc23a' : '#c81e2e'; q.fillRect(0, i * 16, 8, 16); } }); t.wrapT = T.RepeatWrapping; t.repeat.y = 3; return t; })() })); }
    m.position.set(o.x, o.y ?? 0, o.z); this.task.add(m); m.tint = q => m.traverse(e => { if (e.material && !e.isSprite) { e.material.color.set(q); e.material.emissive?.set(q); } }); return m;
  }
  draw(dt) {
    this.resize(); this.t += dt; this.cheer = Math.max(0, this.cheer - dt); const ch = Math.min(1, this.cheer) * .28 + .025;
    this.fans.forEach((g, i) => g.position.y = Math.abs(Math.sin(this.t * (this.cheer ? 9 : 2.2) + i * 1.6)) * ch);
    if (this.flash) { this.flash[1] -= dt; this.rings[this.flash[0]].material.emissiveIntensity = .75 + Math.abs(Math.sin(this.t * 16)) * 1.5; if (this.flash[1] <= 0) { this.rings[this.flash[0]].material.emissiveIntensity = .75; this.flash = null; } }
    if (this.earth) this.earth.rotation.y += dt * .02;
    if (this.wx) { const { p, g, v, k } = this.wx; for (let i = 0; i < p.length; i += 3) { p[i + 1] -= v * dt; if (k !== 'rain') p[i] += Math.sin(this.t + i) * dt * .5; if (p[i + 1] < 0) p[i + 1] = 14; } g.attributes.position.needsUpdate = true; }
    for (let i = this.parts.length; i--;) { const q = this.parts[i]; q.l -= dt; if (q.l <= 0) { this.dyn.remove(q.m); q.m.material.dispose(); this.parts.splice(i, 1); continue; } q.v[1] -= 4 * dt; q.m.position.x += q.v[0] * dt; q.m.position.y += q.v[1] * dt; q.m.position.z += q.v[2] * dt; q.m.material.opacity = q.l / .7; }
    this.boards.forEach(b => b.visible = this.cam.position.z * b.userData.z < F.W + 1);
    this.r.render(this.s, this.cam);
  }
}
