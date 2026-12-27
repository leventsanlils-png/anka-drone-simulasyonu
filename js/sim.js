// Orhaniyespor Anka — fizik, kurallar ve yapay zekâ (tarayıcı + node). Birimler: metre, saniye.
export const F = { L: 10, W: 5, H: 6, GX: 8.5, GY: 3.2, R: .2, RI: .44, RT: .06 };
F.RC = F.RI + F.RT;
export const GEARS = [2.2, 3.2, 4.4, 5.6, 7];
export const ROLES = ['Golcü', 'Destek', 'Orta saha', 'Savunma', 'Kaleci'];
const FORM = { 1: [0], 2: [0, 4], 3: [0, 1, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4] };
export const rolesFor = (n, st) => FORM[n].map((i, k) => k === 1 && st === 2 && n > 2 ? '2. golcü' : ROLES[i]);
const cl = (v, a, b) => v < a ? a : v > b ? b : v;
const hyp = Math.hypot;
export const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
export const zeroIn = () => ({ p: 0, r: 0, t: 0, y: 0, turbo: 0, flip: 0, gear: 3 });

export function makeDrone(o) {
  return Object.assign({
    id: 0, team: 0, slot: 0, role: 0, striker: false, name: '', pid: null, led: '#ffffff', level: 3,
    x: 0, y: 1, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, in: zeroIn(), en: 1, tb: false,
    flip: 0, fcd: 0, back: false, out: false, gate: null, hold: 0, n1: 0, n2: 0, nt: 0, goals: 0
  }, o);
}

// Tek drone için hareket adımı. İstemci tahmini de aynı işlevi kullanır.
export function stepDrone(d, dt, pillars) {
  const i = d.in;
  d.tb = !!i.turbo && d.en > .02;
  d.en = cl(d.en + (d.tb ? -.42 : .16) * dt, 0, 1);
  const lim = GEARS[cl(i.gear | 0, 1, 5) - 1] * (d.tb ? 1.45 : 1);
  d.yaw = wrap(d.yaw + i.y * 2.7 * dt);
  const c = Math.cos(d.yaw), s = Math.sin(d.yaw);
  let p = i.p, r = i.r; const m = hyp(p, r); if (m > 1) { p /= m; r /= m; }
  const tx = (c * p - s * r) * lim, tz = (s * p + c * r) * lim, ty = i.t * 3.4;
  let ax = (tx - d.vx) * 3.2, az = (tz - d.vz) * 3.2; const am = hyp(ax, az), A = d.tb ? 17 : 12;
  if (am > A) { ax *= A / am; az *= A / am; }
  d.vx += ax * dt; d.vz += az * dt; d.vy += cl((ty - d.vy) * 5, -13, 11) * dt;
  d.fcd = Math.max(0, d.fcd - dt);
  if (i.flip && !d.flip && d.fcd <= 0) {
    d.flip = .6; d.fcd = 2.5;
    const q = hyp(tx, tz); if (q > .5) { d.vx += tx / q * 2.2; d.vz += tz / q * 2.2; }
  }
  if (d.flip) d.flip = Math.max(0, d.flip - dt);
  d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
  let hit = 0; const e = .45, R = F.R;
  const wall = (k, v, a, b) => {
    if (d[k] < a) { d[k] = a; if (d[v] < 0) { hit = Math.max(hit, -d[v]); d[v] *= -e; } }
    if (d[k] > b) { d[k] = b; if (d[v] > 0) { hit = Math.max(hit, d[v]); d[v] *= -e; } }
  };
  wall('x', 'vx', -F.L + R, F.L - R); wall('z', 'vz', -F.W + R, F.W - R); wall('y', 'vy', R, F.H - R);
  for (const g of [-1, 1]) {                       // kale halkası (torus)
    const X = d.x - g * F.GX; if (Math.abs(X) > .5) continue;
    const Y = d.y - F.GY, q = hyp(Y, d.z) || 1e-6, ry = Y / q, rz = d.z / q;
    hit = Math.max(hit, push(d, X, (q - F.RC) * ry, (q - F.RC) * rz, F.R + F.RT, e));
  }
  if (pillars) for (const o of pillars) hit = Math.max(hit, push(d, d.x - o.x, 0, d.z - o.z, R + o.r, e));
  return hit;
}
function push(d, a, b, c, min, e) {
  const q = hyp(a, b, c); if (q >= min || q < 1e-6) return 0;
  a /= q; b /= q; c /= q; const k = min - q; d.x += a * k; d.y += b * k; d.z += c * k;
  const vn = d.vx * a + d.vy * b + d.vz * c; if (vn >= 0) return 0;
  d.vx -= (1 + e) * vn * a; d.vy -= (1 + e) * vn * b; d.vz -= (1 + e) * vn * c; return -vn;
}

/* phases: count → play → (pen) → setend → … → end ; free: kuralsız uçuş */
export class Sim {
  constructor(o = {}) {
    this.o = Object.assign({ size: 3, dur: 180, sets: 3, free: false, rules: true }, o);
    this.d = []; this.ev = []; this.tick = 0; this.time = 0; this.pillars = null;
    this.g = [0, 0]; this.s = [0, 0]; this.pn = [0, 0]; this.tot = [0, 0]; this.set = 1;
    this.ph = this.o.free ? 'play' : 'count'; this.tm = this.o.free ? 0 : 4; this.clock = this.o.dur;
    this.shots = []; this.shot = null; this.so = null; this.winner = -1;
  }
  add(o) { const d = makeDrone(o); d.id = this.d.length; d.in = zeroIn(); this.d.push(d); return d; }
  /** slots: [[{pid,name,led,level}|null…],[…]] */
  roster(slots, level = 3) {
    for (const t of [0, 1]) FORM[this.o.size].forEach((role, i) => {
      const s = slots?.[t]?.[i];
      this.add({ team: t, slot: i, role, striker: i === 0 || (this.o.strikers === 2 && i === 1 && this.o.size > 2), name: s?.name || 'Bot', pid: s?.pid || null, led: s?.led || '#ffffff', level });
    });
    this.place(); return this;
  }
  place() {
    const X = [2.2, 4, 4.6, 6.3, 7.5], Z = [0, 1.7, -1.7, 1.2, 0];
    for (const d of this.d) {
      const k = d.team ? 1 : -1;
      Object.assign(d, { x: k * X[d.role], z: k * Z[d.role], y: d.role === 4 ? 2.6 : 1.4, vx: 0, vy: 0, vz: 0, yaw: d.team ? Math.PI : 0, en: 1, flip: 0, fcd: 0, back: false, out: false, gate: null, hold: 0 });
    }
  }
  offside(t) { return this.d.some(d => d.team === t && d.back); }
  emit(k, o) { this.ev.push(Object.assign({ k }, o)); }

  step(dt = 1 / 60) {
    this.tick++; this.time += dt;
    const live = this.ph === 'play' || this.ph === 'pen';
    if (this.ph === 'count') {
      const a = Math.ceil(this.tm); this.tm -= dt; const b = Math.ceil(this.tm);
      if (a !== b && b > 0 && b < 4) this.emit('count', { n: b });
      if (this.tm <= 0) { this.ph = 'play'; this.clock = this.o.dur; this.emit('start', { set: this.set }); }
    } else if (this.ph === 'setend') { this.tm -= dt; if (this.tm <= 0) this.nextSet(); }
    else if (this.ph === 'pen') this.penStep(dt);
    else if (this.ph === 'play' && !this.o.free) {
      this.clock -= dt;
      if (this.clock <= 0) { this.clock = 0; this.emit('whistle'); this.closeSet(); }
    }
    for (const d of this.d) {
      if (d.out) continue;
      if (!d.pid && live && !d.script) think(this, d, dt);
      if (d.script) d.script(this, d, dt);
      if (!live) { const g = d.in.gear; d.in = zeroIn(); d.in.gear = g; }
      const h = stepDrone(d, dt, this.pillars);
      if (h > 1.6) this.emit('hit', { s: h, x: d.x, y: d.y, z: d.z });
    }
    this.collide();
    if (this.ph === 'play' || this.ph === 'pen') for (const d of this.d) if (!d.out) this.rule(d, dt);
  }
  collide() {
    const D = this.d, R2 = 2 * F.R;
    for (let i = 0; i < D.length; i++) for (let j = i + 1; j < D.length; j++) {
      const a = D[i], b = D[j]; if (a.out || b.out) continue;
      let x = b.x - a.x, y = b.y - a.y, z = b.z - a.z; const q = hyp(x, y, z);
      if (q >= R2 || q < 1e-6) continue;
      x /= q; y /= q; z /= q; const k = (R2 - q) / 2;
      a.x -= x * k; a.y -= y * k; a.z -= z * k; b.x += x * k; b.y += y * k; b.z += z * k;
      const vn = (b.vx - a.vx) * x + (b.vy - a.vy) * y + (b.vz - a.vz) * z; if (vn >= 0) continue;
      const J = -vn * .82, pa = a.flip ? .6 : 1, pb = b.flip ? .6 : 1; // takla atan daha az sarsılır
      a.vx -= J * x * pa; a.vy -= J * y * pa; a.vz -= J * z * pa; b.vx += J * x * pb; b.vy += J * y * pb; b.vz += J * z * pb;
      if (vn < -1.2) this.emit('hit', { s: -vn, x: a.x + x * F.R, y: a.y + y * F.R, z: a.z + z * F.R, a: a.id, b: b.id });
    }
  }
  rule(d, dt) {
    if (d.back && (d.team ? d.x > .1 : d.x < -.1)) { d.back = false; if (!this.offside(d.team)) this.emit('onside', { t: d.team }); }
    let inside = -1;
    for (const g of [0, 1]) {
      const X = d.x - (g ? F.GX : -F.GX); if (Math.abs(X) < F.R && hyp(d.y - F.GY, d.z) < F.RI) inside = g;
    }
    const back = g => (g ? d.x > F.GX : d.x < -F.GX);
    if (inside >= 0) {
      if (!d.gate) d.gate = { g: inside, from: back(inside), t: 0 };
      d.gate.t += dt;
      if (this.o.rules && d.gate.g === d.team && this.ph === 'play' && d.gate.t > 3) { d.gate.t = -2; this.penalty(d, 'Kale halkasını 3 saniyeden uzun kapattı'); }
    } else if (d.gate) {
      const { g, from } = d.gate; d.gate = null; const to = back(g);
      if (from === to) return;
      this.emit('pass', { id: d.id, g, front: !from });
      if (g !== d.team && !from && d.striker) this.goal(d);
      else if (g === d.team && from && this.o.rules && this.ph === 'play') this.penalty(d, 'Kendi kalesinden ters yönde geçti');
    }
  }
  penalty(d, why) { const t = 1 - d.team; if (!this.o.free) this.pn[t]++; this.emit('penalty', { t, id: d.id, why }); }
  goal(d) {
    const t = d.team;
    if (this.ph === 'pen') { if (this.shot && this.shot.t === t && !this.shot.done) { this.shot.done = 1; this.shot.goal = 1; } return; }
    if (this.o.rules && this.offside(t)) { this.emit('nogoal', { t, id: d.id }); return; }
    this.g[t]++; this.tot[t]++; d.goals++;
    if (this.o.rules) for (const e of this.d) if (e.team === t) e.back = t ? e.x <= .1 : e.x >= -.1;
    this.emit('goal', { t, id: d.id, n: d.name });
  }
  closeSet() {
    this.shots = [];
    for (let i = 0; i < Math.max(...this.pn); i++) for (const t of [0, 1]) if (i < Math.min(3, this.pn[t])) this.shots.push({ t });
    if (this.shots.length) { this.emit('pens', { n: this.shots.length }); this.startPen(); } else this.endSet();
  }
  startPen() { this.ph = 'pen'; this.shot = null; this.tm = 2.5; this.place(); this.d.forEach(d => d.out = true); }
  penStep(dt) {
    this.tm -= dt; const s = this.shot;
    if (!s) {
      if (this.tm > 0) return;
      const n = this.shots.shift(); this.shot = n; this.tm = 10; this.place();
      for (const d of this.d) d.out = true;
      const a = this.d.find(d => d.team === n.t && d.striker), T = this.d.filter(d => d.team !== n.t), b = T[T.length - 1], k = n.t ? 1 : -1;
      Object.assign(a, { out: false, x: k * .6, y: 2.4, z: 0 });
      Object.assign(b, { out: false, x: -k * 7, y: 2.6, z: 0 });
      this.pk = b.id; this.emit('shot', { t: n.t, n: a.name, so: !!this.so }); return;
    }
    if (!s.done && this.tm > 0) return;
    if (this.so) { this.so.g[s.t] += s.goal ? 1 : 0; this.so.n[s.t]++; } else if (s.goal) { this.g[s.t]++; this.tot[s.t]++; }
    this.emit('shotend', { t: s.t, goal: !!s.goal }); this.shot = null; this.tm = 2;
    this.d.forEach(d => d.out = true);
    if (this.so) {
      const [a, b] = this.so.g, [m, n] = this.so.n, L = Math.max(0, 3 - m), M = Math.max(0, 3 - n);
      if (a > b + M || b > a + L || (m === n && m >= 3 && a !== b)) return this.finish(a > b ? 0 : 1);
      if (m === n && m >= 6) return this.finish(-1);
      if (!this.shots.length) this.shots.push({ t: 0 }, { t: 1 });
    } else if (!this.shots.length) this.endSet();
  }
  endSet() {
    this.shot = null; const [a, b] = this.g, w = a > b ? 0 : b > a ? 1 : -1; if (w >= 0) this.s[w]++;
    this.d.forEach(d => { d.out = false; }); this.ph = 'setend'; this.tm = 6;
    this.emit('setend', { set: this.set, w, g: [a, b] });
  }
  nextSet() {
    const need = Math.floor(this.o.sets / 2) + 1, [a, b] = this.s;
    if (a >= need || b >= need || this.set >= this.o.sets) {
      if (a !== b) return this.finish(a > b ? 0 : 1);
      this.so = { g: [0, 0], n: [0, 0] }; this.shots = [{ t: 0 }, { t: 1 }, { t: 0 }, { t: 1 }, { t: 0 }, { t: 1 }];
      this.emit('shootout'); return this.startPen();
    }
    this.set++; this.g = [0, 0]; this.pn = [0, 0]; this.place(); this.ph = 'count'; this.tm = 4;
  }
  finish(w) { this.winner = w; this.ph = 'end'; this.d.forEach(d => d.out = false); this.emit('end', { w }); }

  // ---- ağ için sıkıştırılmış durum
  pack() {
    const c = Math.round;
    return {
      t: 's', n: this.tick, p: this.ph, m: c((this.ph === 'play' ? this.clock : this.tm) * 10), g: this.g, s: this.s, q: this.pn, e: this.set, k: this.shot ? this.shot.t : -1, o: this.so,
      d: this.d.map(d => [c(d.x * 100), c(d.y * 100), c(d.z * 100), c(d.vx * 50), c(d.vy * 50), c(d.vz * 50), c(d.yaw * 100), (d.tb ? 1 : 0) | (d.back ? 2 : 0) | (d.out ? 4 : 0), c(d.flip * 100), c(d.en * 50)])
    };
  }
  static unpackDrone(a) { return { x: a[0] / 100, y: a[1] / 100, z: a[2] / 100, vx: a[3] / 50, vy: a[4] / 50, vz: a[5] / 50, yaw: a[6] / 100, tb: !!(a[7] & 1), back: !!(a[7] & 2), out: !!(a[7] & 4), flip: a[8] / 100, en: a[9] / 50 }; }
}

/* ---------- yapay zekâ ---------- */
const SPEED = [.3, .4, .52, .68, .85], ERR = [.55, .42, .3, .2, .1];
export function flyTo(d, x, y, z, o = {}) {
  const dx = x - d.x, dy = y - d.y, dz = z - d.z, q = hyp(dx, dz), sp = o.speed ?? 1, i = d.in;
  const want = o.thru ? 1 : cl(q * .75, 0, 1), k = q > 1e-4 ? want * sp / q : 0;
  // hedef hızdan gelen fren, aşırı salınımı önler
  let wx = dx * k - d.vx * .05, wz = dz * k - d.vz * .05;
  const c = Math.cos(d.yaw), s = Math.sin(d.yaw);
  i.p = cl(wx * c + wz * s, -1, 1); i.r = cl(-wx * s + wz * c, -1, 1); i.t = cl(dy * 1.6 - d.vy * .12, -1, 1);
  const face = o.face ?? (q > .4 ? Math.atan2(dz, dx) : d.yaw); i.y = cl(wrap(face - d.yaw) * 2, -1, 1);
  i.gear = o.gear ?? 5; i.turbo = o.turbo ? 1 : 0; i.flip = 0;
}
// Kale halkasının arkasından/önüne geçerken halkayı yandan dolaş
function route(d, x, y, z, o) {
  for (const g of [-1, 1]) {
    const P = g * F.GX, here = (d.x - P) * g > -.25, there = (x - P) * g > 0;
    if (here !== there && hyp(d.y - F.GY, d.z) < 1.15 && Math.abs(d.x - P) < 1.4) {
      const sd = d.z >= 0 ? 1 : -1; return flyTo(d, d.x + (here ? .1 * g : -.1 * g), d.y, sd * 1.6, { ...o, thru: 1 });
    }
    if (here !== there && Math.abs(d.x - P) < 2.2) return flyTo(d, P - g * (here ? 1 : -1) * 1.2, d.y, (d.z >= 0 ? 1 : -1) * Math.max(1.25, Math.abs(d.z)), { ...o, thru: 1 });
  }
  flyTo(d, x, y, z, o);
}
export function think(sim, d, dt) {
  const L = cl(d.level, 1, 5) - 1, sp = SPEED[L], me = d.team, k = me ? -1 : 1;      // k: hücum yönü
  d.nt -= dt; if (d.nt <= 0) { d.nt = .5 + Math.random() * .7; d.n1 = (Math.random() - .5) * 2 * ERR[L]; d.n2 = (Math.random() - .5) * 2 * ERR[L]; d.slip = Math.random() < .42 - L * .05 ? (Math.random() < .5 ? -.75 : .75) : 0; }
  const foes = sim.d.filter(e => e.team !== me && !e.out), fs = foes.filter(e => e.striker).sort((a, b) => (a.back - b.back) || k * (a.x - b.x))[0], my = sim.d.find(e => e.team === me && e.striker);
  const o = { speed: d.striker ? sp : Math.min(1, sp * 1.3) }, GX = k * F.GX;
  if (d.back) return route(d, -k * 1.2, 2.2 + d.n1, d.z * .8 + (Math.abs(d.z) < .5 ? .8 : 0), { ...o, turbo: L > 2 });
  if (d.striker && !(sim.o.hold && !sim.time)) {
    if (sim.offside(me)) return flyTo(d, -k * 1.2, 2.6, Math.sin(sim.time) * 1.5, { ...o, face: k > 0 ? 0 : Math.PI });
    const dist = (GX - d.x) * k, rad = hyp(d.y - F.GY, d.z);
    if (dist < -.1 && rad > F.RI) return route(d, GX - k * 2, F.GY, 0, o);
    if (d.stuck > 1.1) { d.wait = .9 + Math.random(); d.stuck = 0; d.side = Math.random() < .5 ? 1 : -1; }
    if (d.wait > 0) { d.wait -= dt; return flyTo(d, GX - k * 2.6, F.GY + d.side * .9, d.side * 1.6, o); }
    d.stuck = dist < 1.3 ? (d.stuck || 0) + dt : 0;
    if (dist > 2.6) d.aim = 1.9 - L * .3 + Math.random() * .8; else d.aim -= dt;
    const open = !foes.some(e => !e.striker && hyp(e.x - GX, e.y - F.GY, e.z) < .75);
    if (dist < 2.3 && (d.aim < (open ? 0 : -1.6)) && rad < .34 + dist * .12) return flyTo(d, GX + k * .9, F.GY + d.n1 * .5, d.n2 * .5, { speed: Math.max(sp, .7), thru: 1, turbo: L > 1 && dist > .5, face: k > 0 ? 0 : Math.PI });
    if (dist < 1 && rad > .4) return flyTo(d, GX - k * 1.9, F.GY + d.n1, d.n2 * 2, o);
    // yoldaki savunmacıyı yandan geç
    let ay = F.GY + d.n1, az = d.n2 * 2;
    for (const e of foes) { const q = hyp(e.x - d.x, e.y - d.y, e.z - d.z); if (q < 1.3 && (e.x - d.x) * k > 0) { az += d.z >= e.z ? 1.2 : -1.2; ay += d.y >= e.y ? .5 : -.5; if (L > 2 && q < .8 && d.fcd <= 0 && Math.random() < .02) { flyTo(d, GX - k * 1.7, ay, az, o); d.in.flip = 1; return; } } }
    return flyTo(d, GX - k * 1.7, cl(ay, .6, 5.3), cl(az, -4, 4), { ...o, turbo: L > 2 && dist > 6 });
  }
  if (d.role === 1 && my && !my.back && !sim.offside(me)) {            // destek: golcünün önünü aç
    const near = foes.filter(e => (e.x - my.x) * k > -.3).sort((a, b) => hyp(a.x - my.x, a.z - my.z) - hyp(b.x - my.x, b.z - my.z))[0];
    if (near && Math.abs(near.x) < F.GX - .3) return flyTo(d, near.x, near.y + d.n1, near.z + d.n2, o);
    return flyTo(d, cl(my.x + k * 1.4, -8, 8), my.y, my.z + .8, o);
  }
  if (!fs) return flyTo(d, -k * 4, 2.6, 0, o);
  const own = -k * F.GX, threat = (fs.x - own) * k;                    // rakip golcünün kalemize uzaklığı
  if (d.role === 4) {
    const lag = Math.min(1, dt * (2.5 + L * 1.6)); d.fy = (d.fy ?? fs.y) + (fs.y - (d.fy ?? fs.y)) * lag; d.fz = (d.fz ?? fs.z) + (fs.z - (d.fz ?? fs.z)) * lag;
    const f = cl(1.6 / Math.max(1, threat), 0, 1), near = threat < 3 && threat > .1 && !fs.back;
    return route(d, own + k * (near ? cl(threat * .45, .34, .9) : .5), F.GY + cl((d.fy - F.GY) * f, -.4, .4) + d.n1 * .4, cl(d.fz * f, -.42, .42) + d.n2 * .4 + (d.slip || 0), { ...o, speed: near ? 1 : o.speed, turbo: near && L > 2, face: k > 0 ? 0 : Math.PI });
  }
  const r = d.role === 3 ? .35 : .6, cover = d.role === 3 ? 4.5 : 9;   // savunma ve orta saha
  if (!fs.back && threat < cover && threat > .8) return flyTo(d, fs.x - k * .1, fs.y + d.n1, fs.z + d.n2, { ...o, turbo: L > 2 && threat < 3 });
  return flyTo(d, own + k * cl(threat * r, 1.6, 7.5), cl(fs.y, 1, 4.5) + d.n1, fs.z * .7 + (d.role === 2 ? .8 : -.5), o);
}
