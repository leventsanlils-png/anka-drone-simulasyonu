// Oyun döngüsü: yerel maç, akademi, online kurucu ve online oyuncu
import { World, TEAM } from './render.js';
import { Sim, stepDrone, makeDrone, wrap, zeroIn, F } from './sim.js';
import * as In from './input.js'; import * as Au from './audio.js';
import { Runner, LESSON, lessonSim } from './academy.js';
const $ = s => document.querySelector(s), DT = 1 / 60;
export const CAMS = { takip: 'Takip', pilot: 'Pilot yeri', fpv: 'Drone gözü', tv: 'Yayın', ust: 'Kuş bakışı' };
export const LEDS = ['#ffffff', '#ffc23a', '#35f29a', '#33d6ff', '#b57bff', '#ff6fb5', '#ff7a1a'];
const mmss = s => { s = Math.max(0, Math.ceil(s)); return (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0'); };

export class Game {
  constructor(cv, q) { this.w = new World(cv, q); this.cam = 'takip'; this.mode = null; this.acc = 0; this.last = performance.now(); this.onEnd = () => { }; this.fps = 60; this.demo(); const f = n => { requestAnimationFrame(f); if (!this.stopped) this.frame(n); }; requestAnimationFrame(f);
    // Kurucunun sekmesi arka plana düşse bile maç sürsün
    try { this.wk = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),33)']))); this.wk.onmessage = () => { if (document.hidden && this.mode === 'host') { const n = performance.now(), d = Math.min(.25, (n - this.last) / 1000); this.last = n; this.advance(d); } }; } catch { } }
  demo() { this.stop(); this.mode = 'demo'; this.sim = new Sim({ size: 5, dur: 9999, sets: 1 }).roster(null, 4); this.sim.ph = 'play'; this.sim.clock = 9999; this.me = null; this.names = ['ANKA', 'RAKİP']; }
  stop() { this.run?.dispose(); this.run = null; this.sim = null; this.net = null; this.me = null; this.own = null; this.buf = []; this.paused = false; this.lesson = null; this.fin = null; Au.engine(0, false); Au.music(false); this.w.taskClear(); this.w.orbit = this.w.pitch = 0; }
  begin(mode) { document.body.classList.add('playing'); document.body.dataset.mode = mode; this.mode = mode; this.w.snap = 1; this.w.cy = this.me ? this.me.yaw : 0; In.flush(); Au.unlock(); Au.music(true); this.msg(''); $('#fin').hidden = true; $('#pause').hidden = true; this.hudKey = ''; }
  /* modlar */
  solo(o, me) {
    this.stop(); const a = [[], []]; if (!o.watch) a[o.side][o.slot] = { pid: 'me', name: me.name, led: me.led }; this.sim = new Sim(o).roster(a, o.level); this.me = this.sim.d.find(d => d.pid) || null; this.o = o; this.names = o.side ? ['RAKİP', 'ANKA'] : ['ANKA', 'RAKİP']; this.w.setArena(o.arena); this.cam = o.watch ? 'tv' : this.cam === 'tv' || this.cam === 'ust' ? 'takip' : this.cam; this.begin(o.watch ? 'izle' : 'solo');
  }
  free(arena, me) { this.stop(); this.sim = new Sim({ free: true, rules: false }); this.me = this.sim.add({ team: 0, striker: true, pid: 'me', name: me.name, led: me.led, x: -6 }); this.names = ['ANKA', '']; this.w.setArena(arena); this.begin('serbest'); this.note('Serbest uçuş. Halkalardan geçmeyi dene.'); }
  train(task, me) { this.stop(); this.names = ['ANKA', 'RAKİP']; this.w.setArena(this.w.aid); this.run = new Runner(task, this.w, me, (k, t) => { if (k === 'ok') Au.play('ok'); else this.note(t); }); this.sim = this.run.sim; this.me = this.run.me; this.task = task; this.cam = this.cam === 'tv' || this.cam === 'ust' ? 'takip' : this.cam; this.begin('akademi'); $('#taskn').textContent = task.n; $('#taskt').textContent = task.tip; Au.say(task.n + '. ' + task.tip); }
  teach() { this.stop(); this.lesson = { i: -1, q: 0 }; const st = this.lesson; st.i = 0; this.sim = lessonSim(st); this.names = ['MAVİ', 'KIRMIZI']; this.cam = 'ust'; this.w.setArena('anka'); this.begin('taktik'); $('#taskp').textContent = ''; this.say0(); }
  say0() { const l = LESSON[this.lesson.i]; $('#taskn').textContent = `Taktik ${this.lesson.i + 1} / ${LESSON.length}`; $('#taskt').textContent = l.s; Au.say(l.s); }
  lessonGo(d) { const l = this.lesson; if (!l) return; l.i = Math.max(0, l.i + d); l.q = 0; if (l.i >= LESSON.length) { l.i = 0; return this.ui.leave(); } this.say0(); }
  host(net, lob) {
    this.stop(); this.net = net; this.lob = lob; this.sim = new Sim(lob).roster(lob.slots, lob.level); this.me = this.sim.d.find(d => d.pid === net.id) || null; this.names = lob.names; this.w.setArena(lob.arena); if (!this.me) this.cam = 'tv'; else if (this.cam === 'tv') this.cam = 'takip';
    this.r = {}; const ro = this.sim.d.map(d => ({ team: d.team, slot: d.slot, role: d.role, striker: d.striker, name: d.name, pid: d.pid, led: d.led })); net.send('*', { t: 'start', ro, o: { arena: lob.arena, names: lob.names, sets: lob.sets, size: lob.size, dur: lob.dur } }); this.ro = ro; this.begin('host');
  }
  client(net, m) {
    this.stop(); this.net = net; this.ro = m.ro; this.o = m.o; this.names = m.o.names; this.buf = []; this.st = null; this.w.setArena(m.o.arena); this.my = m.ro.findIndex(r => r.pid === net.id); this.own = this.my >= 0 ? makeDrone({ ...m.ro[this.my], id: this.my }) : null; this.me = this.own; if (!this.own) this.cam = 'tv'; else if (this.cam === 'tv') this.cam = 'takip'; this.fc = 0; this.begin('client');
  }
  netMsg(from, m) {
    if (this.mode === 'host') { if (m.t === 'in' && Array.isArray(m.i)) { const o = this.r[from] ||= { fc: m.i[6] | 0 }, c = v => Math.max(-1, Math.min(1, (+v || 0) / 100)); o.p = c(m.i[0]); o.r = c(m.i[1]); o.t = c(m.i[2]); o.y = c(m.i[3]); o.turbo = m.i[4] ? 1 : 0; o.gear = Math.max(1, Math.min(5, m.i[5] | 0)); if ((m.i[6] | 0) !== o.fc) { o.fc = m.i[6] | 0; o.q = 1; } o.at = performance.now(); } return; }
    if (this.mode !== 'client') return;
    if (m.t === 's' && Array.isArray(m.d) && m.d.length === this.ro.length) {
      if (this.st && m.n <= this.st.n) return; const now = performance.now(), T = m.n * 1000 / 60, off = now - T; this.off = this.off == null || off < this.off || Math.abs(off - this.off) > 1500 ? off : this.off + (off - this.off) * .01; const u = m.d.map(Sim.unpackDrone); this.st = m; this.buf.push({ T, u }); if (this.buf.length > 40) this.buf.shift();
      if (this.own) { const s = u[this.my], o = this.own, lat = Math.min(.25, (this.rtt || 60) / 2000 + .03), live = m.p === 'play' || m.p === 'pen'; o.en = s.en; o.back = s.back; o.out = s.out; const tx = s.x + s.vx * lat, ty = s.y + s.vy * lat, tz = s.z + s.vz * lat, e = Math.hypot(tx - o.x, ty - o.y, tz - o.z), k = !live || e > 1.8 ? 1 : e > .5 ? .35 : .14; o.x += (tx - o.x) * k; o.y += (ty - o.y) * k; o.z += (tz - o.z) * k; o.vx += (s.vx - o.vx) * k; o.vy += (s.vy - o.vy) * k; o.vz += (s.vz - o.vz) * k; o.yaw = wrap(o.yaw + wrap(s.yaw - o.yaw) * (k === 1 ? 1 : .06)); }
    }
    if (m.t === 'ev' && Array.isArray(m.e)) m.e.forEach(e => this.event(e));
    if (m.t === 'fin') { this.fin = m; this.finish(m); }
  }
  /** oyuncu ayrıldı → drone'u bot devralır */
  gone(pid) { if (this.mode !== 'host') return; const d = this.sim?.d.find(d => d.pid === pid); if (d) { d.pid = null; this.ro[d.id].pid = null; this.note(`${d.name} ayrıldı, dronunu bot devraldı`); } }
  advance(dt) {
    if (!this.sim || this.paused) return; const s = this.sim; this.acc += dt; let n = 0; const slow = 1;
    if (this.mode === 'host') for (const d of s.d) if (d.pid && d !== this.me) { const r = this.r[d.pid]; if (r) { const dead = performance.now() - r.at > 1200; d.in = dead ? { ...zeroIn(), gear: r.gear } : { p: r.p, r: r.r, t: r.t, y: r.y, turbo: r.turbo, gear: r.gear, flip: r.q ? 1 : 0 }; } }
    while (this.acc >= DT * slow && n < 16) { this.acc -= DT; n++; if (this.me && s.d.includes(this.me)) { this.me.in = { ...this.inp, flip: this.fq ? 1 : 0 }; } s.step(DT); this.run?.step(DT); if (n === 1) { this.fq = 0; for (const k in this.r || {}) this.r[k].q = 0; } if (s.ev.length) { const E = s.ev; s.ev = []; if (this.mode === 'host') this.net.send('*', { t: 'ev', e: E.filter(e => e.k !== 'pass') }); E.forEach(e => { this.event(e); this.run?.on(e); }); } if (this.run?.done && !this.fin) { this.fin = 1; setTimeout(() => this.ui.taskEnd(this.task, this.run.done), 700); } }
    if (this.acc > .3) this.acc = 0;
    if (this.mode === 'host' && n) { const q = performance.now(); if (q - (this.ls || 0) > 45) { this.ls = q; this.net.send('*', s.pack(), true); } }
    if (this.lesson) { this.lesson.q += dt; const L = LESSON[this.lesson.i], t = 2.5 + L.s.length * .072; if (this.lesson.q > t && !(Au.snd.voice && window.speechSynthesis?.speaking && this.lesson.q < t + 6)) this.lessonGo(1); }
  }
  frame(n) {
    const dt = Math.min(.1, (n - this.last) / 1000); this.last = n; if (dt <= 0) return; this.fps += (1 / dt - this.fps) * .05; if (!this.eco && !document.hidden) { this.lo = this.fps < 28 ? (this.lo || 0) + dt : 0; if (this.lo > 5) { this.eco = 1; this.w.lighten(); } } const play = this.mode !== 'demo', i = this.inp = In.read();
    if (play) { if (i.cam) this.nextCam(); if (i.pause) this.ui.pause(); if (i.color) this.color(); if (i.flip && !this.paused) { this.fq = 1; this.fc = (this.fc || 0) + 1; if (this.me && this.me.fcd <= 0 && !this.me.flip && this.run) this.run.fl = (this.run.fl || 0) + 1; } if (i.gear !== this.lg) { if (this.lg) Au.play('gear'); this.lg = i.gear; } }
    let v = [];
    if (this.mode === 'client') v = this.view(dt, n); else if (this.sim) { this.advance(dt); const s = this.sim; if (!s) return; const a = this.paused ? 0 : this.acc; v = s.d.map(d => ({ ...d, x: d.x + d.vx * a, y: d.y + d.vy * a, z: d.z + d.vz * a, me: d === this.me, hl: this.lesson && LESSON[this.lesson.i].hl(d) })); }
    if (this.mode === 'demo') v.forEach(d => d.name = '');
    this.w.sync(v, dt); const me = v.find(d => d.me && !d.out); this.w.camera(play ? (this.me && !me ? 'tv' : this.cam) : 'tv', me, dt); this.w.draw(dt);
    if (play) { Au.engine(me ? Math.hypot(me.vx, me.vy, me.vz) + (me.tb ? 3 : 0) : 1.5, !this.paused); this.hud(v, me); }
  }
  view(dt, n) {
    const o = this.own; if (o && this.st) { o.in = { ...this.inp, flip: this.fq ? 1 : 0 }; this.fq = 0; const live = this.st.p === 'play' || this.st.p === 'pen'; if (live && !o.out) { let t = dt; while (t > 1e-4) { stepDrone(o, Math.min(t, DT)); t -= DT; } } }
    if (o && n - (this.li || 0) > 45) { this.li = n; const i = this.inp, c = q => Math.round(q * 100); this.net.send(this.net.hid, { t: 'in', i: [c(i.p), c(i.r), c(i.t), c(i.y), i.turbo ? 1 : 0, i.gear, this.fc || 0] }, true); }
    if (!this.buf.length) return []; const T = n - this.off - 110; let b = this.buf[this.buf.length - 1], a = b; for (let k = this.buf.length - 1; k > 0; k--) if (this.buf[k - 1].T <= T) { a = this.buf[k - 1]; b = this.buf[k]; break; } const f = b.T > a.T ? Math.max(0, Math.min(1.5, (T - a.T) / (b.T - a.T))) : 1;
    return this.ro.map((r, k) => { const p = a.u[k], q = b.u[k], me = k === this.my, L = (x, y) => x + (y - x) * f; return me ? { ...o, id: k, me } : { ...r, id: k, ...q, x: L(p.x, q.x), y: L(p.y, q.y), z: L(p.z, q.z), yaw: p.yaw + wrap(q.yaw - p.yaw) * f }; });
  }
  state() { const s = this.mode === 'client' ? this.st : this.sim; if (!s) return null; return this.mode === 'client' ? { ph: s.p, tm: s.m / 10, g: s.g, s: s.s, pn: s.q, set: s.e, shot: s.k, so: s.o, sets: this.o.sets } : { ph: s.ph, tm: s.ph === 'play' ? s.clock : s.tm, g: s.g, s: s.s, pn: s.pn, set: s.set, shot: s.shot ? s.shot.t : -1, so: s.so, sets: s.o.sets }; }
  hud(v, me) {
    const s = this.state(); if (!s) return; const free = this.sim?.o.free, set = (q, t) => { const e = $(q); if (e.textContent !== t) e.textContent = t; };
    const R = this.run, tm = R && R.k !== 'duel' ? R.T - R.time : s.tm, clk = this.mode === 'serbest' ? '∞' : mmss(tm);
    set('#g0', s.so ? s.so.g[0] : s.g[0]); set('#g1', s.so ? s.so.g[1] : s.g[1]); set('#n0', this.names[0]); set('#n1', this.names[1]); set('#clk', clk); set('#setl', R && R.k !== 'duel' ? 'Kalan süre' : s.so ? 'Penaltı atışları' : s.ph === 'pen' ? 'Penaltı' : `Set ${s.set}/${s.sets}  ·  ${s.s[0]}-${s.s[1]}`); set('#pen0', s.pn[0] ? 'Penaltı ' + s.pn[0] : ''); set('#pen1', s.pn[1] ? 'Penaltı ' + s.pn[1] : '');
    if (R) set('#taskp', R.text());
    const i = this.inp; if (me) { set('#alt', me.y.toFixed(1) + ' m'); set('#spd', (Math.hypot(me.vx, me.vz) * 3.6).toFixed(0) + ' km/sa'); $('#en').style.width = me.en * 100 + '%'; const k = '' + i.gear; if (this.gk !== k) { this.gk = k; document.querySelectorAll('#gear i').forEach((e, n) => e.classList.toggle('on', n < i.gear)); } }
    $('#me').hidden = !me; const wb = !!me?.back; $('#back').hidden = !wb; if (wb) $('#back').style.setProperty('--d', me.team ? '1' : '-1');
    set('#src', (i.src === 'kumanda' ? 'Kumanda' : i.src === 'dokunmatik' ? 'Dokunmatik' : In.pad() ? 'Kumanda hazır' : 'Klavye') + (this.mode === 'client' ? ` · ${Math.round(this.rtt || 0)} ms` : '')); set('#camn', CAMS[this.cam]);
    this.w.setInfo({ g: s.so ? s.so.g : s.g, s: s.s, c: clk, n: this.names, m: s.so ? 'Penaltı atışları' : 'Set ' + s.set });
    const c = $('#map').getContext('2d'); c.clearRect(0, 0, 200, 100); c.strokeStyle = 'rgba(255,255,255,.5)'; c.strokeRect(1, 1, 198, 98); c.beginPath(); c.moveTo(100, 0); c.lineTo(100, 100); c.stroke(); for (const g of [0, 1]) { c.strokeStyle = TEAM[g].c; c.lineWidth = 4; c.beginPath(); c.moveTo(g ? 185 : 15, 42); c.lineTo(g ? 185 : 15, 58); c.stroke(); c.lineWidth = 1; }
    for (const d of v) if (!d.out) { c.fillStyle = TEAM[d.team].c; c.beginPath(); c.arc(100 + d.x * 10, 50 + d.z * 10, d.me ? 6 : 4.5, 0, 7); c.fill(); if (d.striker || d.me) { c.strokeStyle = d.me ? '#fff' : '#ffc21a'; c.lineWidth = 2; c.stroke(); c.lineWidth = 1; } }
  }
  msg(t, big) { const e = $('#msg'); e.textContent = t; e.className = big ? 'big' : ''; e.hidden = !t; clearTimeout(this.mt); if (t) this.mt = setTimeout(() => e.hidden = true, big ? 1600 : 3200); }
  note(t) { this.msg(t); }
  event(e) {
    if (this.mode === 'demo') { if (e.k === 'goal') this.w.goalFx(e.t); return; } const N = this.names, me = this.me, mine = me && (e.id === me.id), my = t => me && me.team === t;
    switch (e.k) {
      case 'count': this.msg(String(e.n), 1); Au.play('count'); break;
      case 'start': this.msg('BAŞLA!', 1); Au.play('start'); if (e.set === 1) Au.say('Maç başladı'); break;
      case 'hit': { const q = this.mode === 'client' && this.own ? this.own : me, d = q ? Math.hypot(e.x - q.x, e.y - q.y, e.z - q.z) : 5; if (e.s > 1.5 && d < 9) Au.play('hit', e.s / (1 + d * .4)); this.w.spark(e.x, e.y, e.z, '#ffd9a0', Math.min(8, e.s * 2 | 0), 2.5); if (me && (e.a === me.id || e.b === me.id || (e.a == null && d < .5))) { this.w.shake = Math.min(1, e.s / 6); In.rumble(Math.min(1, e.s / 6), 90); } break; }
      case 'goal': this.w.goalFx(e.t); Au.play('goal'); this.msg(mine ? 'GOL! SENİN GOLÜN!' : `GOL! ${N[e.t]}`, 1); if (!this.run) Au.say(`Gol! ${N[e.t].toLocaleLowerCase('tr')}. ${my(e.t) ? 'Kendi yarı sahana dön.' : ''}`); In.rumble(1, 350); break;
      case 'nogoal': Au.play('bad'); this.note('Gol sayılmadı: önce tüm takım kendi yarı sahasına dönmeli'); break;
      case 'onside': if (my(e.t)) { this.note('Takım hazır, yeniden hücum!'); Au.play('ok'); } break;
      case 'penalty': Au.play('bad'); this.note(`${N[e.t] || 'Rakip'} penaltı kazandı: ${e.why}`); break;
      case 'whistle': Au.play('whistle'); this.note('Süre doldu'); break;
      case 'pens': this.note('Set sonu penaltıları kullanılıyor'); break;
      case 'shootout': this.msg('PENALTI ATIŞLARI', 1); Au.say('Penaltı atışları'); break;
      case 'shot': this.note(`${N[e.t]} atıyor: ${e.n} · 10 saniye`); Au.play('start'); break;
      case 'shotend': this.msg(e.goal ? 'GOL!' : 'KURTARIŞ!', 1); if (e.goal) { this.w.goalFx(e.t); Au.play('goal'); } else Au.play('bad'); break;
      case 'setend': this.msg(e.w < 0 ? `Set berabere ${e.g[0]}-${e.g[1]}` : `Seti ${N[e.w]} aldı ${e.g[0]}-${e.g[1]}`); Au.play('whistle'); break;
      case 'end': if (this.mode !== 'client' && !this.run) { const s = this.sim, f = { t: 'fin', w: e.w, s: [...s.s], g: [...s.tot], so: s.so?.g || null, gl: s.d.map(d => d.goals), ro: s.d.map(d => ({ n: d.name, t: d.team, r: d.role, pid: d.pid })) }; if (this.mode === 'host') this.net.send('*', f); this.finish(f); } break;
    }
  }
  finish(f) { if (this.finished === f) return; this.finished = f; Au.play('whistle'); setTimeout(() => this.ui.matchEnd(f, this.mode), 1500); }
  nextCam() { const k = Object.keys(CAMS); do this.cam = k[(k.indexOf(this.cam) + 1) % k.length]; while (!this.me && (this.cam === 'takip' || this.cam === 'fpv')); this.w.snap = 1; this.note('Kamera: ' + CAMS[this.cam]); }
  color() { if (!this.me) return; const c = LEDS[(LEDS.indexOf(this.me.led) + 1) % LEDS.length]; this.me.led = c; if (this.ro && this.mode === 'client') this.ro[this.my].led = c; this.ui.led(c); }
}
