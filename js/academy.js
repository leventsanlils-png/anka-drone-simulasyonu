// Anka Akademi: 5 eğitim, 40 görev + drone futbolu taktik anlatımı
import { F, Sim, flyTo } from './sim.js';
const z = (x, y, q, r = .9, h = 1.2) => ({ x, y, z: q, r, h }), g = (x, y, q, yaw = 0, shape, mv) => ({ x, y, z: q, yaw, shape, mv, r: .55 });
const P = Math.PI;
export const COURSES = [
  { id: 'temel', n: 'İlk Kanat', d: 'Kalkış, irtifa, yön ve yumuşak iniş', xp: 60, t: [
    { n: 'İlk kalkış', tip: 'Sol çubuğu yukarı it, halkanın içinde 3 saniye havada kal.', k: 'zones', T: 40, hold: 3, L: [z(-6, 2.2, 0)] },
    { n: 'İrtifa merdiveni', tip: 'Alçak, orta ve yüksek bölgede sırayla bekle.', k: 'zones', T: 50, hold: 2, L: [z(-6, 1, 0), z(-6, 2.8, 0), z(-6, 4.8, 0)] },
    { n: 'İleri ve geri', tip: 'Sağ çubukla ileri git, dur, geri dön.', k: 'zones', T: 45, hold: 1.5, L: [z(0, 2, 0), z(5, 2, 0), z(-5, 2, 0)] },
    { n: 'Yana kayış', tip: 'Drone’u döndürmeden sağa ve sola kay.', k: 'zones', T: 45, hold: 1.5, L: [z(-4, 2, 3), z(-4, 2, -3), z(-4, 2, 3)] },
    { n: 'Olduğun yerde dön', tip: 'Sol çubuğu yana it. Dört köşeye burnunu çevirerek ilerle.', k: 'zones', T: 60, hold: 1, L: [z(-5, 2, 3), z(4, 2, 3), z(4, 2, -3), z(-5, 2, -3)] },
    { n: 'İlk halka', tip: 'Turuncu halkaların içinden sırayla geç.', k: 'rings', T: 50, L: [g(-3, 2, 0), g(1, 2.6, 0), g(5, 3.2, 0)] },
    { n: 'Yumuşak iniş', tip: 'Pistin üstünde alçal, yavaşça yere kon ve bekle.', k: 'land', T: 45, L: [[4, 2], [-4, -2]] },
    { n: 'Pilotluk sınavı', tip: 'Halkalardan geç, bölgede dur ve inişle bitir.', k: 'rings', T: 60, L: [g(-3, 2, 1.5), g(2, 3.4, -1.5), g(6, 2, 1)], then: { k: 'land', L: [[0, 0]] } }] },
  { id: 'parkur', n: 'Parkur Ustası', d: 'Hassas kontrol, engeller ve hareketli halkalar', xp: 90, t: [
    { n: 'Zikzak', tip: 'Sağlı sollu dizilen halkalardan geç.', k: 'rings', T: 45, L: [g(-6, 2, 2), g(-3, 2, -2), g(0, 2, 2), g(3, 2, -2), g(6, 2, 2)] },
    { n: 'Direk slalomu', tip: 'Direklere çarpmadan aralarından geç.', k: 'rings', T: 50, pil: [[-4, 0], [-1, 0], [2, 0], [5, 0]], L: [g(-4, 2, 1.6), g(-1, 2, -1.6), g(2, 2, 1.6), g(5, 2, -1.6)] },
    { n: 'Kare ve üçgen', tip: 'Farklı şekillerdeki geçitlerin tam ortasını hedefle.', k: 'rings', T: 50, L: [g(-5, 2, 0, 0, 'kare'), g(-1, 3.4, 1.5, 0, 'ucgen'), g(3, 2, -1.5, 0, 'kare'), g(6.5, 3.6, 0, 0, 'ucgen')] },
    { n: 'Hareketli halkalar', tip: 'Halkanın hareketini izle, zamanla ve geç.', k: 'rings', T: 60, L: [g(-4, 2.6, 0, 0, 0, [0, 0, 1.3]), g(0, 2.6, 0, 0, 0, [0, .9, 0]), g(4, 2.6, 0, 0, 0, [0, 0, 1.5])] },
    { n: 'Geri dönüş', tip: 'Sahanın sonuna git, dön ve aynı yoldan gel.', k: 'rings', T: 55, L: [g(-2, 2.4, 1.5), g(4, 2.4, 1.5), g(7, 2.4, 0, P / 2), g(4, 2.4, -1.5), g(-2, 2.4, -1.5)] },
    { n: 'Yükselen spiral', tip: 'Her halkada biraz daha yüksel.', k: 'rings', T: 60, L: [g(-3, 1, 2.4), g(0, 1.9, 0, P / 2), g(-3, 2.8, -2.4), g(-6, 3.7, 0, P / 2), g(-3, 4.7, 2.4)] },
    { n: 'Turbo koşusu', tip: 'Turboyu düzlüklerde kullan, enerjini bitirme.', k: 'rings', T: 32, L: [g(-4, 2.5, 3), g(6, 2.5, 3), g(6, 3.2, -3), g(-6, 3.2, -3), g(0, 2.5, 0)] },
    { n: 'Parkur finali', tip: 'Direkler, hareketli halkalar ve iniş bir arada.', k: 'rings', T: 75, pil: [[-2, 0], [3, 1.5]], L: [g(-5, 2, 2), g(-2, 3, -1.8, 0, 'kare'), g(1, 3, 0, 0, 0, [0, 1, 0]), g(4, 2, -1), g(7, 4, 0, P / 2)], then: { k: 'land', L: [[0, -3]] } }] },
  { id: 'hucum', n: 'Alev Hücumu', d: 'Bitiricilik, zamanlama ve savunma geçme', xp: 120, t: [
    { n: 'Boş kaleye gol', tip: 'Rakip halkadan önden arkaya geç. 2 gol at.', k: 'goals', T: 60, n1: 2 },
    { n: 'Gol ve dönüş', tip: 'Golden sonra kendi yarı sahana dönmeden yeni gol sayılmaz.', k: 'goals', T: 75, n1: 3 },
    { n: 'Yeşilde gir', tip: 'Kale yeşil yanarken gir. Kırmızıda giriş sayılmaz.', k: 'goals', T: 80, n1: 3, light: 2.6 },
    { n: 'Kaleciye karşı', tip: 'Kaleciyi bir yana çek, boşalan yerden gir.', k: 'goals', T: 90, n1: 2, foe: [4], lv: 1 },
    { n: 'Takla ile geç', tip: 'Takla atarken çarpışmada daha az sarsılırsın.', k: 'goals', T: 90, n1: 2, foe: [4], lv: 2, flips: 2 },
    { n: 'Çift savunma', tip: 'Savunmacıyı yanından geç, kaleciyi yanılt.', k: 'goals', T: 110, n1: 2, foe: [3, 4], lv: 2 },
    { n: 'Penaltı', tip: '10 saniyede kaleciyi geç. 3 golü tamamla.', k: 'goals', T: 100, n1: 3, foe: [4], lv: 1, pen: 1 },
    { n: 'Hücum finali', tip: 'Üç savunmacıya karşı 3 gol.', k: 'goals', T: 150, n1: 3, foe: [2, 3, 4], lv: 2 }] },
  { id: 'savunma', n: 'Kale Kalkanı', d: 'Kale önü, kanat ve yükseklik savunması', xp: 140, t: [
    { n: 'Kale önünde dur', tip: 'Kendi kalenin önündeki bölgeyi koru.', k: 'zones', T: 40, hold: 6, L: [z(-7.6, 3.2, 0, .7)] },
    { n: 'İlk kurtarış', tip: 'Rakip golcüye çarparak yolunu 3 kez kes.', k: 'cut', T: 60, n1: 3, att: 1, lv: 1 },
    { n: 'Kaleyi koru', tip: '45 saniyede en çok 2 gol ye.', k: 'defend', T: 45, max: 2, att: 1, lv: 1 },
    { n: 'Merkez savunması', tip: 'Golcüyü orta sahada karşıla.', k: 'cut', T: 75, n1: 5, att: 1, lv: 2 },
    { n: 'Ters geçiş yasak', tip: 'Kendi halkandan arkadan öne geçersen penaltı olur. En çok 4 gol ye.', k: 'defend', T: 50, max: 4, att: 1, lv: 2 },
    { n: 'İkili savunma', tip: 'Takım arkadaşın kalede, sen önünde oyna.', k: 'defend', T: 60, max: 5, att: 1, sup: 1, mate: [4], lv: 3 },
    { n: 'Yoğun baskı', tip: 'Golcü ve desteğe karşı ayakta kal.', k: 'defend', T: 75, max: 7, att: 1, sup: 1, lv: 2 },
    { n: 'Savunma finali', tip: 'Usta rakibe karşı 90 saniye.', k: 'defend', T: 90, max: 10, att: 1, sup: 1, mate: [4], lv: 4 }] },
  { id: 'takim', n: 'Anka Takımı', d: 'Roller, destek ve gerçek maç senaryoları', xp: 170, t: [
    { n: 'Golcüyü izle', tip: 'Golcünün 2 metre yakınında toplam 12 saniye kal.', k: 'near', T: 50, sec: 12 },
    { n: 'Yol aç', tip: 'Kaleciyi oyala, golcün 2 gol atsın.', k: 'support', T: 90, n1: 2, foe: [4], lv: 2 },
    { n: 'Çift savunmayı aç', tip: 'Savunmacıları golcünden uzak tut.', k: 'support', T: 110, n1: 2, foe: [3, 4], lv: 2 },
    { n: '1’e 1 düello', tip: '60 saniyede rakibinden çok gol at.', k: 'duel', size: 1, dur: 60, lv: 1 },
    { n: '2’ye 2 düello', tip: 'Kalecin arkanda. Hücumu sen yönet.', k: 'duel', size: 2, dur: 75, lv: 2 },
    { n: 'Kaleci sensin', tip: '2’ye 2 maçta kaleyi sen koru.', k: 'duel', size: 2, dur: 75, lv: 2, slot: 1 },
    { n: '3’e 3 maç', tip: 'Golden sonra tüm takım dönmeli.', k: 'duel', size: 3, dur: 90, lv: 3 },
    { n: 'Şampiyonluk finali', tip: '5’e 5 tam kadro.', k: 'duel', size: 5, dur: 120, lv: 3 }] }
];
COURSES.forEach(c => c.t.forEach((t, i) => { t.id = c.id + i; t.c = c; }));
export const TASKS = COURSES.flatMap(c => c.t);

export class Runner {
  constructor(task, world, me, ev) {
    this.t = task; this.w = world; this.ev = ev; this.time = 0; this.i = 0; this.held = 0; this.cnt = 0; this.bad = 0; this.done = null; this.obj = []; world.taskClear();
    const lv = task.lv || 1; let s;
    if (task.k === 'duel') { const sl = task.slot || 0, a = [[], []]; a[0][sl] = { pid: 'me', name: me.name, led: me.led }; s = new Sim({ size: task.size, dur: task.dur, sets: 1 }).roster(a, lv); this.me = s.d.find(d => d.pid); s.d.forEach(d => { if (!d.team) d.level = Math.min(5, lv + 1); }); }
    else {
      s = new Sim({ free: true, rules: ['goals', 'defend', 'cut', 'support'].includes(task.k) }); const sup = task.k === 'support' || task.k === 'near';
      this.me = s.add({ team: 0, role: sup ? 1 : 0, striker: !sup && task.k !== 'defend' && task.k !== 'cut', pid: 'me', name: me.name, led: me.led, x: task.k === 'defend' || task.k === 'cut' ? -6.5 : -7, y: .2 });
      if (sup) s.add({ team: 0, role: 0, striker: true, name: 'Golcün', level: 3, x: -5, y: 2, z: 1 });
      (task.mate || []).forEach(r => s.add({ team: 0, role: r, name: 'Takım arkadaşın', level: 2, x: -7.6, y: 3 }));
      (task.foe || []).forEach((r, i) => s.add({ team: 1, role: r, name: 'Rakip', level: lv, x: 7.6 - i, y: 3, yaw: P }));
      if (task.att) s.add({ team: 1, role: 0, striker: true, name: 'Rakip golcü', level: lv, x: 5, y: 2.5, yaw: P }); if (task.sup) s.add({ team: 1, role: 1, name: 'Rakip destek', level: lv, x: 6, y: 2, z: 2, yaw: P });
    }
    if (task.pil) { s.pillars = task.pil.map(([x, q]) => ({ x, z: q, r: .22 })); s.pillars.forEach(o => world.taskAdd('pillar', o)); }
    this.sim = s; this.T = task.T || task.dur; this.build(task);
  }
  build(t) { this.k = t.k; this.L = t.L || []; this.i = 0; this.held = 0; this.obj.forEach(o => this.w.task.remove(o)); this.obj = this.L.map((o, i) => t.k === 'zones' ? this.w.taskAdd('zone', o) : t.k === 'rings' ? this.w.taskAdd('ring', { ...o, n: i + 1 }) : this.w.taskAdd('pad', { x: o[0], y: .03, z: o[1], r: .8 })); this.tint(); }
  tint() { this.obj.forEach((o, i) => { o.visible = i >= this.i; o.tint(i === this.i ? '#35f29a' : '#ff8a1f'); }); }
  next() { this.i++; this.held = 0; this.ev('ok'); if (this.i >= this.L.length) { if (this.t.then && !this.th) { this.th = 1; this.build(this.t.then); } else this.finish(true); } else this.tint(); }
  finish(ok) { if (this.done) return; const left = 1 - this.time / this.T; let st = 0; if (ok) { if (this.k === 'defend') st = this.cnt <= this.t.max / 3 ? 3 : this.cnt <= this.t.max * .67 ? 2 : 1; else if (this.k === 'duel') { const [a, b] = this.sim.tot; st = a - b >= 3 ? 3 : a - b === 2 ? 2 : 1; } else st = left > .5 ? 3 : left > .22 ? 2 : 1; } this.done = { ok, stars: st }; }
  step(dt) {
    if (this.done) return; const d = this.me, t = this.t, s = this.sim; if (this.k !== 'duel') this.time += dt;
    if (this.k === 'zones') { const q = this.L[this.i], inn = Math.hypot(d.x - q.x, d.z - q.z) < q.r && Math.abs(d.y - q.y) < q.h / 2; this.held = inn ? this.held + dt : Math.max(0, this.held - dt); if (this.held >= t.hold) this.next(); }
    else if (this.k === 'rings') {
      this.L.forEach((q, i) => { if (q.mv) { const w = Math.sin(this.time * .9 + i); this.obj[i].position.set(q.x + q.mv[0] * w, q.y + q.mv[1] * w, q.z + q.mv[2] * w); } });
      const o = this.obj[this.i].position, q = this.L[this.i], c = Math.cos(q.yaw), n = Math.sin(q.yaw), X = d.x - o.x, Z = d.z - o.z, u = X * c + Z * n, v = -X * n + Z * c, r = Math.hypot(v, d.y - o.y);
      if (this.pi === this.i && Math.sign(u) !== Math.sign(this.pu) && r < q.r && Math.abs(u) < .5) { this.pi = -1; this.next(); } else { this.pi = this.i; this.pu = u; }
    } else if (this.k === 'land') { const q = this.L[this.i]; this.held = d.y < .26 && Math.hypot(d.x - q[0], d.z - q[1]) < .8 && Math.hypot(d.vx, d.vz) < .3 ? this.held + dt : 0; if (this.held > 1.5) this.next(); }
    else if (this.k === 'near') { const m = s.d[1]; if (Math.hypot(m.x - d.x, m.y - d.y, m.z - d.z) < 2) this.held += dt; if (this.held >= t.sec) this.finish(true); }
    if (t.light) { this.green = Math.floor(this.time / t.light) % 2 === 0; const m = this.w.rings[1].material, c = this.green ? '#35f29a' : '#ff2a3c'; m.color.set(c); m.emissive.set(c); }
    if (t.pen && !d.back) { this.pt = (this.pt ?? 10) - dt; if (this.pt <= 0) { this.pt = 10; Object.assign(d, { x: -1, y: 2, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0 }); this.ev('msg', 'Süre doldu, yeni penaltı'); } }
    if (this.time >= this.T) this.finish(this.k === 'defend');
  }
  /** oyun olayları */
  on(e) {
    const t = this.t; if (this.done) return;
    if (e.k === 'goal') {
      if (this.k === 'goals' && e.t === 0) { if (t.light && !this.green) { this.ev('msg', 'Kırmızıda girdin, sayılmadı'); return; } this.cnt++; this.pt = 10; if (this.cnt >= t.n1) { if (t.flips && (this.fl || 0) < t.flips) this.ev('msg', `En az ${t.flips} takla atmalısın`); else this.finish(true); } }
      if (this.k === 'support' && e.t === 0 && ++this.cnt >= t.n1) this.finish(true);
      if (this.k === 'defend' && e.t === 1 && ++this.cnt > t.max) this.finish(false);
    }
    if (e.k === 'hit' && this.k === 'cut' && e.a != null) { const a = this.sim.d[e.a], b = this.sim.d[e.b]; if ((a === this.me && b.team && b.striker) || (b === this.me && a.team && a.striker)) if (this.time - (this.lc || -9) > .8) { this.lc = this.time; this.ev('ok'); if (++this.cnt >= t.n1) this.finish(true); } }
    if (e.k === 'penalty' && this.k === 'defend' && e.t === 1) { this.ev('msg', 'Penaltı! Bir gol yedin sayıldı'); if (++this.cnt > t.max) this.finish(false); }
    if (e.k === 'end') this.finish(this.sim.tot[0] > this.sim.tot[1]);
  }
  text() { const t = this.t; switch (this.k) { case 'zones': return `Bölge ${Math.min(this.i + 1, this.L.length)}/${this.L.length} · ${this.held.toFixed(1)} / ${t.hold} sn`; case 'rings': return `Halka ${Math.min(this.i + 1, this.L.length)}/${this.L.length}`; case 'land': return `Pist ${Math.min(this.i + 1, this.L.length)}/${this.L.length}`; case 'near': return `Yakınlık ${this.held.toFixed(0)} / ${t.sec} sn`; case 'cut': return `Kesme ${this.cnt}/${t.n1}`; case 'defend': return `Yenen gol ${this.cnt} / en çok ${t.max}`; case 'duel': return 'Maçı kazan'; default: return `Gol ${this.cnt}/${t.n1}` + (t.pen ? ` · Şut süresi ${Math.ceil(this.pt ?? 10)}` : '') + (t.flips ? ` · Takla ${this.fl || 0}/${t.flips}` : ''); } }
  dispose() { this.w.taskClear(); const m = this.w.rings[1].material; m.color.set('#ff2a3c'); m.emissive.set('#ff2a3c'); }
}

/* ---- Taktik anlatımı: senaryolu 5’e 5 ---- */
const X = [2.2, 4, 4.6, 6.3, 7.5], Z = [0, 1.7, -1.7, 1.2, 0], base = (t, r) => [(t ? 1 : -1) * X[r], r === 4 ? 3.1 : 2, (t ? 1 : -1) * Z[r]];
export const LESSON = [
  { s: 'Merhaba Anka pilotları! Drone futbolunda iki takım, top şeklindeki dronlarla uçarak karşılaşır.', hl: () => 1 },
  { s: 'Saha yirmi metreye on metredir ve ağla çevrilidir. Mavi takım solda, kırmızı takım sağda başlar.', hl: () => 1 },
  { s: 'Sarı işaretli drone golcüdür. Gol atma hakkı yalnızca golcünündür.', hl: d => d.striker },
  { s: 'Golcü, rakip halkanın içinden önden arkaya tamamen geçerse gol olur.', hl: d => d.striker && !d.team, go: (d, q) => !d.team && d.striker ? (q < 2.6 ? [6.8, F.GY, 0] : [9.5, F.GY, 0]) : null },
  { s: 'Golden sonra tüm takım kendi yarı sahasına döner. Dönmeden atılan gol sayılmaz.', hl: d => !d.team, go: (d, q) => !d.team && d.striker ? (q < 1.6 ? [9.3, 3.2, 2] : q < 3 ? [6.5, 3, 2.2] : [-2.2, 2, 0]) : null },
  { s: 'İki golcülü eğitim modunda destek oyuncusu da gol atabilir; savunmanın işi zorlaşır.', hl: d => d.role < 2, go: d => d.role === 1 ? [(d.team ? 1 : -1) * 2.4, 2.4, (d.team ? 1 : -1) * 1.1] : null },
  { s: 'Destek oyuncusu golcünün önünde uçar, savunmayı iter ve yol açar.', hl: d => !d.team && d.role < 2, go: d => d.team ? null : d.role === 0 ? [4.5, 3, .3] : d.role === 1 ? [6.2, 3.1, .4] : null },
  { s: 'Savunma oyuncuları rakip golcünün rotasını keser. Çarpışma serbesttir.', hl: d => d.team && (d.role === 3 || d.role === 2), go: d => !d.team ? (d.striker ? [4, 3, 0] : null) : d.role === 3 ? [4.7, 3, .1] : d.role === 2 ? [4.6, 3.3, -.5] : null },
  { s: 'Kaleci halkanın önünde bekler. Kendi halkasından ters yönde geçerse rakip penaltı kazanır.', hl: d => d.role === 4, go: d => d.role === 4 ? [(d.team ? 1 : -1) * 8, F.GY, Math.sin(performance.now() / 400) * .4] : null },
  { s: 'Maç üç settir. Her set üç dakika sürer, iki set alan kazanır. Eşitlikte penaltı atışları yapılır.', hl: () => 0 },
  { s: 'Artık hazırsın. Rolünü seç, takımınla konuş ve küllerinden doğan Anka gibi uç!', hl: () => 1, go: d => [Math.cos(d.id * .628 + performance.now() / 1500) * 4, 2 + d.role * .4, Math.sin(d.id * .628 + performance.now() / 1500) * 3] }
];
export function lessonSim(state) { const s = new Sim({ size: 5, free: true, rules: false }).roster(null, 3); for (const d of s.d) { d.name = ''; d.script = () => { const L = LESSON[state.i], p = L.go?.(d, state.q) || base(d.team, d.role); flyTo(d, p[0], p[1], p[2], { speed: .8, face: d.team ? P : 0, thru: p[0] > 9 }); }; } return s; }
