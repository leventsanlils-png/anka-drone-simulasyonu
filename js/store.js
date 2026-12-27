// Veri ve oturum katmanı: Firebase (online) veya localStorage (deneme). Üst katman ikisini ayırt etmez.
import { FIREBASE } from './config.js';
const cfg = globalThis.__FB || FIREBASE;
export const online = !!cfg;
const DOM = '@anka.example.com';                       // sporcudan e-posta istenmez; kullanıcı adından üretilir
export const slug = s => String(s).trim().toLocaleLowerCase('tr').replace(/[çğıöşü]/g, c => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' }[c])).replace(/[^a-z0-9_-]/g, '');
export const uidGen = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const S = { me: null, admin: false, ready: false };
const subs = new Set(); export const onAuth = f => { subs.add(f); if (S.ready) f(); }; const fire = () => { S.ready = true; subs.forEach(f => f()); };
const script = u => new Promise((ok, no) => { const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = () => no(Error('Bağlantı dosyası yüklenemedi')); document.head.append(s); });

/* ---- yerel ağaç ---- */
const KEY = 'anka.db'; let tree = {}; const L = new Set();
const at = (p, t = tree) => p.split('/').reduce((o, k) => o?.[k], t) ?? null;
const save = () => { try { localStorage[KEY] = JSON.stringify(tree); } catch { } };
const loadT = () => { try { tree = JSON.parse(localStorage[KEY] || 'null') || tree; } catch { } };
function put(p, v) { const k = p.split('/'), z = k.pop(); let o = tree; for (const q of k) o = o[q] ||= {}; if (v === null) delete o[z]; else o[z] = JSON.parse(JSON.stringify(v)); }
const pick = l => { let v = at(l.p); if (l.q && v) v = Object.fromEntries(Object.entries(v).filter(([, r]) => r[l.q[0]] === l.q[1])); return v; };
const ping = () => L.forEach(l => { const j = JSON.stringify(pick(l)); if (j !== l.j) { l.j = j; l.f(JSON.parse(j)); } });
const hash = async s => { try { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('anka' + s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); } catch { return 'x' + s.length; } };

let fb, db, auth, second;
export const DB = {
  on(p, f, q) {
    if (online) { let r = db.ref(p); if (q) r = r.orderByChild(q[0]).equalTo(q[1]); const h = r.on('value', s => f(s.val()), () => f(null)); return () => r.off('value', h); }
    const l = { p, f, q }; L.add(l); queueMicrotask(() => { if (L.has(l)) { l.j = JSON.stringify(pick(l)); f(JSON.parse(l.j)); } }); return () => L.delete(l);
  },
  async get(p) { return online ? (await db.ref(p).once('value')).val() : JSON.parse(JSON.stringify(at(p))); },
  async update(m) { if (online) return db.ref().update(m); loadT(); for (const k in m) put(k, m[k]); save(); ping(); },
  raw: () => db, fb: () => fb
};

export async function init() {
  if (online) {
    for (const f of ['app', 'auth', 'database']) await script(`vendor/firebase-${f}-compat.js`);
    fb = window.firebase; fb.initializeApp(cfg); auth = fb.auth(); db = fb.database(); globalThis.__FBHOOK?.(fb, auth, db);
    auth.onAuthStateChanged(async u => {
      S.me = null; S.admin = false;
      if (u) {
        try { await db.ref('adminCheck').once('value'); S.admin = true; } catch { }
        const r = await DB.get('users/' + u.uid).catch(() => null);
        if (S.admin) S.me = { id: u.uid, role: 'yonetici', name: u.displayName || 'Yönetici', team: null, led: '#ffc23a', ...(r || {}) };
        else if (r) S.me = { id: u.uid, ...r };
        if (!S.me) await auth.signOut();
      } fire();
    }); return;
  }
  loadT(); if (!tree.v) {
    const h = await hash('123456'); tree = { v: 1, teams: {}, pilots: {}, users: {} };
    [['kirmizi', 'Anka Kırmızı', '#e0162b'], ['turuncu', 'Anka Turuncu', '#ff7a1a'], ['altin', 'Anka Altın', '#ffc23a'], ['gumus', 'Anka Gümüş', '#b9c1cc']].forEach(([i, name, color]) => tree.teams[i] = { name, color });
    tree.users = { u1: { role: 'sporcu', name: 'Deneme Sporcu 1', username: 'sporcu1', team: 'kirmizi', led: '#ffffff', pw: h }, u2: { role: 'sporcu', name: 'Deneme Sporcu 2', username: 'sporcu2', team: 'turuncu', led: '#ffffff', pw: h }, t1: { role: 'takim', name: 'Anka Kırmızı Sorumlusu', username: 'takim1', team: 'kirmizi', led: '#ffffff', pw: h } };
    tree.pilots = { kirmizi: { u1: 0 }, turuncu: { u2: 0 } }; save();
  }
  addEventListener('storage', e => { if (e.key === KEY) { loadT(); ping(); } });
  let i; try { i = sessionStorage['anka.me']; } catch { } setLocal(i); fire();
}
const setLocal = i => { try { i ? sessionStorage['anka.me'] = i : sessionStorage.removeItem('anka.me'); } catch { } S.admin = i === 'admin'; S.me = i === 'admin' ? { id: 'admin', role: 'yonetici', name: 'Yönetici', team: null, led: '#ffc23a' } : i && at('users/' + i) ? { id: i, ...at('users/' + i) } : null; };
const ERR = { 'auth/invalid-credential': 'Kullanıcı adı veya şifre hatalı.', 'auth/wrong-password': 'Kullanıcı adı veya şifre hatalı.', 'auth/user-not-found': 'Kullanıcı adı veya şifre hatalı.', 'auth/too-many-requests': 'Çok fazla deneme yapıldı. Birkaç dakika sonra tekrar deneyin.', 'auth/network-request-failed': 'İnternet bağlantısı kurulamadı.', 'auth/email-already-in-use': 'Bu kullanıcı adı alınmış.', 'auth/weak-password': 'Şifre en az 6 karakter olmalı.', 'auth/popup-closed-by-user': 'Giriş penceresi kapatıldı.' };
export const errText = e => ERR[e?.code] || (/permission/i.test(e?.message) ? 'Bu işlem için yetkiniz yok.' : e?.message || 'İşlem tamamlanamadı.');
const mail = async u => { const v = await DB.get('logins/' + u).catch(() => null); return u + (v > 1 ? '.' + v : '') + DOM; };

export async function login(role, user, pw) {
  const u = slug(user); if (!u || !pw) throw Error('Kullanıcı adı ve şifreyi yazın.');
  if (online) {
    await auth.signInWithEmailAndPassword(await mail(u), pw); const r = await DB.get('users/' + auth.currentUser.uid).catch(() => null);
    if (!r || r.role !== role) { await auth.signOut(); throw Error(r ? `Bu hesap ${r.role === 'takim' ? 'Takım' : 'Sporcu'} girişinden açılır.` : 'Bu hesap kapatılmış.'); } return;
  }
  const h = await hash(pw), e = Object.entries(tree.users || {}).find(([, r]) => r.username === u); if (!e || e[1].pw !== h) throw Error('Kullanıcı adı veya şifre hatalı.');
  if (e[1].role !== role) throw Error(`Bu hesap ${e[1].role === 'takim' ? 'Takım' : 'Sporcu'} girişinden açılır.`); setLocal(e[0]); fire();
}
export async function loginAdmin() {
  if (!online) { setLocal('admin'); return fire(); }
  await auth.signInWithPopup(new fb.auth.GoogleAuthProvider()); try { await db.ref('adminCheck').once('value'); } catch { await auth.signOut(); throw Error('Bu Google hesabı yönetici olarak tanımlı değil.'); }
}
export async function logout() { if (online) await auth.signOut(); else { setLocal(null); fire(); } }
async function mkAuth(email, pw) { if (!second) second = fb.initializeApp(cfg, 'ikinci'); globalThis.__FBHOOK2?.(second); const a = second.auth(); const c = await a.createUserWithEmailAndPassword(email, pw); await a.signOut(); return c.user.uid; }
export async function createUser({ role, name, username, pw, team }) {
  const u = slug(username); if (u.length < 3) throw Error('Kullanıcı adı en az 3 harf olmalı.'); if (String(pw).length < 6) throw Error('Şifre en az 6 karakter olmalı.'); if (!name.trim()) throw Error('Adı yazın.'); if (!team) throw Error('Takım seçin.');
  if (await DB.get('logins/' + u) || (!online && Object.values(tree.users || {}).some(r => r.username === u))) throw Error('Bu kullanıcı adı alınmış.');
  const id = online ? await mkAuth(u + DOM, pw) : uidGen(), r = { role, name: name.trim().slice(0, 30), username: u, team, led: '#ffffff', at: Date.now() }; if (!online) r.pw = await hash(pw);
  const m = { ['users/' + id]: r, ['logins/' + u]: 1 }; if (role === 'sporcu') m[`pilots/${team}/${id}`] = 0; await DB.update(m); return id;
}
export async function resetPw(id, r, pw) {
  if (String(pw).length < 6) throw Error('Şifre en az 6 karakter olmalı.'); if (!online) return DB.update({ [`users/${id}/pw`]: await hash(pw) });
  // Yönetici SDK'sı olmadan şifre değiştirilemez: yeni hesap açılıp tüm bilgiler ona taşınır.
  const v = (await DB.get('logins/' + r.username) || 1) + 1, n = await mkAuth(`${r.username}.${v}${DOM}`, pw), pr = await DB.get('progress/' + id), xp = r.role === 'sporcu' ? await DB.get(`pilots/${r.team}/${id}`) : null;
  const m = { ['users/' + n]: r, ['users/' + id]: null, ['logins/' + r.username]: v, ['progress/' + n]: pr, ['progress/' + id]: null }; if (r.role === 'sporcu') { m[`pilots/${r.team}/${n}`] = xp || 0; m[`pilots/${r.team}/${id}`] = null; } await DB.update(m);
}
export async function moveUser(id, r, team) { const xp = await DB.get(`pilots/${r.team}/${id}`) || 0, m = { [`users/${id}/team`]: team }; if (r.role === 'sporcu') { m[`pilots/${r.team}/${id}`] = null; m[`pilots/${team}/${id}`] = xp; } await DB.update(m); }
export async function removeUser(id, r) { const m = { ['users/' + id]: null, ['progress/' + id]: null }; if (!online) m['logins/' + r.username] = null; if (r.role === 'sporcu') m[`pilots/${r.team}/${id}`] = null; await DB.update(m); }
/** Sporcunun puanını ve istatistiğini işler */
export async function addProgress(xp, stat = {}, task) {
  const me = S.me; if (!me || me.role !== 'sporcu') return null; const p = await DB.get('progress/' + me.id) || {}, s = p.stats || {}, m = {}; let gain = Math.round(xp);
  if (task) { const old = p.acad?.[task.id] || 0; gain = Math.round(xp * Math.max(0, task.stars - old) / 3); if (task.stars > old) m[`progress/${me.id}/acad/${task.id}`] = task.stars; }
  gain = Math.min(400, gain); const tot = (p.xp || 0) + gain; m[`progress/${me.id}/xp`] = tot; m[`pilots/${me.team}/${me.id}`] = tot; for (const k in stat) m[`progress/${me.id}/stats/${k}`] = (s[k] || 0) + stat[k];
  await DB.update(m); return { gain, tot };
}

/* ---- seviyeler ---- */
export const LEVELS = [[0, 'Kıvılcım'], [300, 'Alev'], [800, 'Kanat'], [1600, 'Yavru Anka'], [3000, 'Anka Pilotu'], [5000, 'Anka Ustası'], [8000, 'Küllerinden Doğan'], [12000, 'Efsane Anka']];
export function levelOf(xp, k = 1) { let i = 0; while (i < LEVELS.length - 1 && xp >= LEVELS[i + 1][0] * k) i++; const a = LEVELS[i][0] * k, b = LEVELS[i + 1]?.[0] * k; return { n: i + 1, name: LEVELS[i][1], pct: b ? Math.round((xp - a) / (b - a) * 100) : 100, next: b || null, xp }; }
export function standings(teams, matches, pilots) {
  const T = {}; for (const id in teams || {}) { const p = Object.values(pilots?.[id] || {}); T[id] = { id, ...teams[id], n: p.length, tr: p.reduce((a, b) => a + (+b || 0), 0), o: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0, mx: 0 }; }
  for (const m of Object.values(matches || {})) for (const [me, op, s, r, g, q] of [[m.a, m.b, m.sa, m.sb, m.ga, m.gb], [m.b, m.a, m.sb, m.sa, m.gb, m.ga]]) {
    const t = T[me]; if (!t) continue; t.o++; t.gf += g; t.ga += q; const w = m.w == null || m.w < 0 ? 0 : (m.w === 0) === (me === m.a) ? 1 : -1; if (w > 0) { t.w++; t.pts += 3; } else if (w < 0) t.l++; else { t.d++; t.pts++; } t.mx += (w > 0 ? 150 : w ? 40 : 80) + 10 * g;
  }
  return Object.values(T).map(t => ({ ...t, lv: levelOf(t.tr + t.mx, 3) })).sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || b.lv.xp - a.lv.xp || a.name.localeCompare(b.name, 'tr'));
}
