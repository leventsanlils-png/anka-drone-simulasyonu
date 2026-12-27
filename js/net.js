/* Online oda bağlantısı. Yıldız düzeni: her sporcu doğrudan odayı kurana bağlanır, maçı kuranın bilgisayarı yönetir.
   Taşıyıcılar: WebRTC (doğrudan) → olmazsa Firebase aktarımı ; önizlemede Claude "room" ; testte BroadcastChannel. */
import { DB, S, online, uidGen } from './store.js';
const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }] };
export const newCode = () => Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPRSTUVYZ23456789'[(Math.random() * 29) | 0]).join('');
class Session {
  constructor(code, host) { this.code = code; this.host = host; this.id = netId(); this.onmsg = () => { }; this.onleave = () => { }; this.onjoin = () => { }; this.via = {}; }
  close() { this.dead = true; }
}
/* ---------- Firebase + WebRTC ---------- */
class FbSession extends Session {
  constructor(code, host) {
    super(code, host); this.db = DB.raw(); this.p = {}; this.un = [];
    const box = this.db.ref(`net/${code}/sig/${this.id}`), h = box.on('child_added', s => { const m = s.val(); s.ref.remove().catch(() => { }); this.sig(m); }); this.un.push(() => box.off('child_added', h));
  }
  post(to, m) { return this.db.ref(`net/${this.code}/sig/${to}`).push({ f: this.id, d: JSON.stringify(m) }); }
  peer(id) {
    if (this.p[id]) return this.p[id]; const o = this.p[id] = { id, q: [], seen: Date.now(), ice: [] };
    if (globalThis.RTCPeerConnection && !globalThis.__NORTC) { const c = o.pc = new RTCPeerConnection(ICE); c.onicecandidate = e => e.candidate && this.post(id, { k: 'ice', c: e.candidate.toJSON() }); c.onconnectionstatechange = () => { if (/failed|closed/.test(c.connectionState) && !this.dead) this.fallback(o); }; c.ondatachannel = e => this.chan(o, e.channel); }
    this.via[id] = 'bağlanıyor'; o.tm = setTimeout(() => { if (!o.fast) this.fallback(o); }, 7000); if (!o.pc) this.fallback(o); return o;
  }
  chan(o, c) { c.onopen = () => { if (c.label === 'f') { o.fast = c; this.via[o.id] = 'doğrudan'; } else o.rel = c; }; c.onclose = () => { if (c.label === 'f') o.fast = null; else o.rel = null; if (!this.dead) this.fallback(o); }; c.onmessage = e => { o.seen = Date.now(); this.onmsg(o.id, JSON.parse(e.data)); }; }
  fallback(o) { if (o.relay || this.dead) return; o.relay = true; this.via[o.id] = 'aktarmalı'; const r = this.db.ref(this.host ? `net/${this.code}/ri/${o.id}` : `net/${this.code}/rs`), h = r.on('value', s => { const v = s.val(); if (v) { o.seen = Date.now(); if (!o.fast) this.onmsg(o.id, JSON.parse(v)); } }, () => { }); this.un.push(() => r.off('value', h)); this.post(o.id, { k: 'relay' }).catch(() => { }); }
  async sig(m) {
    if (!m || this.dead) return; const id = m.f, d = JSON.parse(m.d);
    if (d.k === 'bye') return this.drop(id);
    const o = this.peer(id); o.seen = Date.now(); const c = o.pc;
    if (d.k === 'relay') return this.fallback(o);
    if (d.k === 'm') return this.onmsg(id, d.m);
    if (!c) return;
    try {
      if (d.k === 'offer') { await c.setRemoteDescription(d.s); await c.setLocalDescription(await c.createAnswer()); this.post(id, { k: 'answer', s: { type: 'answer', sdp: c.localDescription.sdp } }); }
      if (d.k === 'answer') await c.setRemoteDescription(d.s);
      if (d.k === 'ice') { if (c.remoteDescription) await c.addIceCandidate(d.c); else o.ice.push(d.c); }
      if (c.remoteDescription) for (const x of o.ice.splice(0)) await c.addIceCandidate(x);
    } catch (e) { console.warn('rtc', e); this.fallback(o); }
  }
  async connect(hostId) {
    this.hid = hostId; const o = this.peer(hostId), c = o.pc; if (!c) return;
    this.chan(o, c.createDataChannel('f', { ordered: false, maxRetransmits: 0 })); this.chan(o, c.createDataChannel('r'));
    await c.setLocalDescription(await c.createOffer()); this.post(hostId, { k: 'offer', s: { type: 'offer', sdp: c.localDescription.sdp } });
  }
  send(to, m, fast) {
    if (this.dead) return; const j = JSON.stringify(m), L = to === '*' ? Object.values(this.p) : [this.p[to]].filter(Boolean); let slow = false;
    for (const o of L) {
      if (fast) { if (o.fast?.readyState === 'open') { if (o.fast.bufferedAmount < 6e4) o.fast.send(j); } else if (o.relay) slow = true; }
      else if (o.rel?.readyState === 'open') o.rel.send(j); else this.post(o.id, { k: 'm', m }).catch(() => { });
    }
    if (slow && Date.now() - (this.lt || 0) > 90) { this.lt = Date.now(); this.db.ref(this.host ? `net/${this.code}/rs` : `net/${this.code}/ri/${this.id}`).set(j).catch(() => { }); }
  }
  drop(id) { const o = this.p[id]; if (!o) return; clearTimeout(o.tm); o.pc?.close(); delete this.p[id]; delete this.via[id]; this.onleave(id); }
  close() {
    if (this.dead) return; for (const o of Object.values(this.p)) this.post(o.id, { k: 'bye' }).catch(() => { }); super.close(); this.un.forEach(f => f());
    for (const o of Object.values(this.p)) { clearTimeout(o.tm); setTimeout(() => o.pc?.close(), 300); }
    if (this.host) setTimeout(() => this.db.ref().update({ ['net/' + this.code]: null }).catch(() => { }).then(() => this.db.ref('lobby/' + this.code).remove()).catch(() => { }), 400);
  }
}
const fbNet = {
  list: f => DB.on('lobby', v => f(Object.values(v || {}).filter(r => r?.ts > Date.now() - 108e5))),
  async create(meta) { const s = new FbSession(meta.code, true), r = s.db.ref('lobby/' + meta.code); await r.set(meta); r.onDisconnect().remove(); s.meta = m => r.update(m).catch(() => { }); return s; },
  async join(code) { const m = await DB.get('lobby/' + code); if (!m) throw Error('Bu kodla açık oda yok.'); const s = new FbSession(code, false); s.info = m; await s.connect(m.host); return s; }
};
/* ---------- Claude önizlemesi (room) ---------- */
class RoomSession extends Session {
  bind(r) { this.r = r; this.map = {}; this.un = [r.on('m', e => { if (e.sameTab) return; const d = e.data || {}; if (d.to !== '*' && d.to !== this.id) return; this.map[e.peer] = d.f; if (d.m?.t === 'bye') return this.onleave(d.f); this.via[d.f] = 'önizleme'; this.onmsg(d.f, d.m); }), r.onPeers(c => c.left.forEach(p => { const id = this.map[p.peer]; if (id) this.onleave(id); }))]; }
  send(to, m, fast) { if (this.dead) return; const n = Date.now(); if (fast && n - (this.lt || 0) < 70) return; if (fast) this.lt = n; this.r.emit('m', { to, f: this.id, m }).catch(() => { }); }
  close() { if (this.dead) return; this.send('*', { t: 'bye' }); super.close(); this.un.forEach(f => f()); setTimeout(() => this.r.leave(), 300); if (this.host) this.lob.presence({ oda: null }); }
}
let room; const roomNet = {
  list(f) { const g = () => f(room.peers().map(p => p.presence.oda).filter(o => o && o.code)); g(); return room.onPeers(g); },
  async create(meta) { const s = new RoomSession(meta.code, true); s.lob = room; s.bind(await room.join('oda-' + meta.code.toLowerCase())); let m = meta; room.presence({ oda: m }); s.meta = x => room.presence({ oda: m = { ...m, ...x } }); return s; },
  async join(code) { const m = room.peers().map(p => p.presence.oda).find(o => o?.code === code); if (!m) throw Error('Bu kodla açık oda yok.'); const s = new RoomSession(code, false); s.info = m; s.hid = m.host; s.lob = room; s.bind(await room.join('oda-' + code.toLowerCase())); return s; }
};
/* ---------- aynı bilgisayarda iki pencere (deneme) ---------- */
class TabSession extends Session {
  constructor(c, h) { super(c, h); this.bc = new BroadcastChannel('anka-' + c); this.bc.onmessage = e => { const d = e.data; if (d.f === this.id || (d.to !== '*' && d.to !== this.id)) return; if (d.m.t === 'bye') return this.onleave(d.f); this.via[d.f] = 'aynı cihaz'; this.onmsg(d.f, d.m); }; }
  send(to, m) { if (!this.dead) this.bc.postMessage({ f: this.id, to, m }); }
  close() { if (this.dead) return; this.send('*', { t: 'bye' }); super.close(); setTimeout(() => this.bc.close(), 100); if (this.host) DB.update({ ['lobby/' + this.code]: null }); }
}
const tabNet = {
  list: fbNet.list, async create(meta) { await DB.update({ ['lobby/' + meta.code]: meta }); const s = new TabSession(meta.code, true); s.meta = async m => { const o = await DB.get('lobby/' + meta.code); if (o) DB.update({ ['lobby/' + meta.code]: { ...o, ...m } }); }; return s; },
  async join(code) { const m = await DB.get('lobby/' + code); if (!m) throw Error('Bu kodla açık oda yok.'); const s = new TabSession(code, false); s.info = m; s.hid = m.host; return s; }
};
export let Net = online ? fbNet : tabNet; export let netKind = online ? 'online' : 'deneme';
export const netReady = online || !window.claude?.use ? Promise.resolve() : Promise.race([window.claude.use('room').then(r => { if (r) { room = r; Net = roomNet; netKind = 'önizleme'; } }).catch(() => { }), new Promise(r => setTimeout(r, 8000))]);
// Deneme hesapları iki cihazda aynı olabilir: önizlemede kimliği cihaza özgü yap
export const netId = () => online ? S.me.id : S.me.id + '-' + (netId.k ||= uidGen().slice(-5));
