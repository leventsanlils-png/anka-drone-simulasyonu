// Kumanda, gerçek RC verici (USB), klavye ve dokunmatik giriş
const LS = 'anka.input'; const load = () => { try { return JSON.parse(localStorage[LS] || '{}'); } catch { return {}; } };
export const cfg = Object.assign({ mode: 2, dead: .1, expo: .35, inv: false, maps: {} }, load());
export const saveCfg = () => { try { localStorage[LS] = JSON.stringify(cfg); } catch { } };
export const keys = new Set(); export const touch = { on: false, l: [0, 0], r: [0, 0], turbo: 0, flip: 0 };
let gear = 3, prev = {}, sel = null; const hits = new Set();
export const getGear = () => gear; export const setGear = g => gear = Math.max(1, Math.min(5, g));
const isField = e => /INPUT|SELECT|TEXTAREA/.test(e.target?.tagName || '');
addEventListener('keydown', e => { if (isField(e)) return; if (!document.body.classList.contains('playing')) return; if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); if (!e.repeat) hits.add(e.code); keys.add(e.code); });
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
export let padBlocked = false;
export function pads() { try { return [...navigator.getGamepads()].filter(Boolean); } catch { padBlocked = true; return []; } }
export function pad() { const p = pads(); if (!p.length) return sel = null; const act = p.find(g => g.buttons.some(b => b.pressed)); if (act) sel = act.index; return p.find(g => g.index === sel) || p[0]; }
/* Standart düzen (Mod 2): sol analog → irtifa/dönüş, sağ analog → ileri-geri/yana */
const STD = { t: [1, -1], y: [0, 1], p: [3, -1], r: [2, 1] }, STD1 = { p: [1, -1], y: [0, 1], t: [3, -1], r: [2, 1] };
export const mapOf = g => cfg.maps[g.id] || (cfg.mode === 1 ? STD1 : STD);
const curve = v => { const s = Math.sign(v), a = Math.abs(v); if (a < cfg.dead) return 0; const x = Math.min(1, (a - cfg.dead) / (1 - cfg.dead)); return s * (x * (1 - cfg.expo) + x * x * x * cfg.expo); };
const edge = (k, v) => { const e = v && !prev[k]; prev[k] = v; return e; };
export function rumble(s = .5, ms = 120) { try { pad()?.vibrationActuator?.playEffect('dual-rumble', { duration: ms, strongMagnitude: s, weakMagnitude: s }); } catch { } }
export function read() {
  const o = { p: 0, r: 0, t: 0, y: 0, turbo: 0, flip: 0, gear, cam: false, pause: false, color: false, src: 'klavye' }, k = c => keys.has(c) ? 1 : 0, tap = c => hits.delete(c);
  o.p = k('KeyW') - k('KeyS'); o.r = k('KeyD') - k('KeyA'); o.y = k('ArrowRight') - k('ArrowLeft'); o.t = Math.min(1, k('ArrowUp') + k('Space')) - Math.min(1, k('ArrowDown') + k('KeyQ'));
  o.turbo = k('ShiftLeft') || k('ShiftRight'); o.flip = tap('KeyF') ? 1 : 0; o.cam = tap('KeyC'); o.pause = tap('KeyP') || tap('Escape'); o.color = tap('KeyX');
  for (let i = 1; i < 6; i++) if (tap('Digit' + i)) gear = i;
  if (touch.on) { o.p += -touch.l[1]; o.r += touch.l[0]; o.y += touch.r[0]; o.t += -touch.r[1]; o.turbo ||= touch.turbo; if (touch.flip) { o.flip = 1; touch.flip = 0; } o.src = 'dokunmatik'; }
  const g = pad();
  if (g) {
    const m = mapOf(g), ax = q => curve((g.axes[q[0]] || 0) * q[1]), b = i => !!g.buttons[i]?.pressed, B = m.b || { flip: 0, cam: 3, color: 2, down: 4, up: 5, turbo: 7, turbo2: 6, pause: 9 };
    const v = { p: ax(m.p), r: ax(m.r), t: ax(m.t) * (cfg.inv ? -1 : 1), y: ax(m.y) }; for (const q in v) if (v[q]) { o[q] = v[q]; o.src = 'kumanda'; }
    if (b(B.turbo) || b(B.turbo2)) o.turbo = 1; if (edge('f', b(B.flip))) o.flip = 1; if (edge('c', b(B.cam))) o.cam = true; if (edge('x', b(B.color))) o.color = true; if (edge('p', b(B.pause))) o.pause = true;
    if (edge('d', b(B.down))) gear = Math.max(1, gear - 1); if (edge('u', b(B.up))) gear = Math.min(5, gear + 1);
  }
  for (const q of 'prty') o[q] = Math.max(-1, Math.min(1, o[q])); o.gear = gear; return o;
}
export const flush = () => hits.clear();
/* Dokunmatik çubuklar */
export function bindStick(el, key) {
  const nub = el.querySelector('i'); let id = null; const set = e => { const r = el.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / (R * .75), y = (e.clientY - r.top - R) / (R * .75); const q = Math.hypot(x, y); if (q > 1) { x /= q; y /= q; } touch[key] = [x, y]; nub.style.transform = `translate(${x * R * .6}px,${y * R * .6}px)`; };
  el.addEventListener('pointerdown', e => { id = e.pointerId; el.setPointerCapture(id); set(e); e.preventDefault(); }); el.addEventListener('pointermove', e => { if (e.pointerId === id) set(e); });
  for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, e => { if (e.pointerId !== id) return; id = null; touch[key] = [0, 0]; nub.style.transform = ''; });
}
