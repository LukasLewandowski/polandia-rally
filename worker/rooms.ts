/**
 * The rooms of the online race at Cloudflare: the same as tools/rooms.ts does for our own server, but every room is an object of its own (Durable Object), found by its code. functions/api/race.ts leads the browsers here.
 * Whoever comes first gets seat 0. The room hands on what one says to the other, looks into nothing of that and writes nothing down. A third one waits in line and gets the first seat that is free.
 * What the room says itself begins with "!", what comes from the other browser with ">"; numbers are handed on as they are. A text that begins with "!" is meant for the room.
 *
 * A room in which nobody says anything falls asleep and costs nothing, the lines stay open meanwhile. So everything that has to be known afterwards stands in the attachment of its line, and there is a timer only while somebody waits for a seat or a cut line has a right to one.
 */
import { CODE, KEY } from '../src/net/code.ts';
import { cleanName } from '../src/net/name.ts';

/** As much of the types of Cloudflare as is needed here; the project does without the package. */
export interface Wire { send(data: string | ArrayBuffer): void; close(code?: number, why?: string): void; accept?(): void; serializeAttachment(o: unknown): void; deserializeAttachment(): any }
export interface State { acceptWebSocket(w: Wire): void; getWebSockets(): Wire[]; setWebSocketAutoResponse(pair: unknown): void; getWebSocketAutoResponseTimestamp(w: Wire): Date | null }
/** One page. side: 0 and 1 = its seat, -1 = in line, -2 = it has gone; n = who came first; hid = nobody looks at it since; told = what it has heard last about the line */
interface Page { key: string; side: number; n: number; name: string; state: string; hid: number; since: number; told: string }
interface Held { key: string; name: string; state: string; timer: ReturnType<typeof setTimeout> }

/** Longest message, people in line; a line may send so many bytes and messages a second, for some seconds more than that. */
const MOST = 65536, LINE = 8, BYTES = 96e3, TALK = 120, BURST = 4;
const STATES = ['lobby', 'go', 'race', 'over'], drives = (p: { state: string } | null | undefined) => p?.state === 'race' || p?.state === 'go';
/** The browser says "!ping" three times a minute (src/net/link.ts) and is answered without waking the room. */
export const PING = '!ping', PONG = '!pong';

export class Room {
  /** ms. While somebody waits: between two looks at the seats; how long nobody may look at a page, and at one with a race; how long a seat may be silent. Always: how long a seat is kept for somebody whose line was cut during a race. */
  static times = { look: 1000, away: 20e3, gone: 60e3, silent: 50e3, held: 12e3 };
  private pages = new Map<Wire, Page>(); private held: (Held | null)[] = [null, null]; private looks: ReturnType<typeof setInterval> | undefined;
  /** how much a line may still say, and when it was heard last: only as long as the room is awake */ private heard = new Map<Wire, { at: number; bytes: number; talk: number }>();

  private state: State;
  constructor(state: State) {
    this.state = state;    const Pair = (globalThis as any).WebSocketRequestResponsePair; if (Pair) state.setWebSocketAutoResponse(new Pair(PING, PONG));
    for (const w of state.getWebSockets()) { const p = w.deserializeAttachment(); if (p && p.side > -2) this.pages.set(w, p); }
  }

  /** GET with an upgrade: ?room=CODE&key=…&wait=1&side=1 as in tools/rooms.ts. POST: a page says goodbye with a letter besides closing its line. */
  async fetch(request: Request): Promise<Response> {
    const q = new URL(request.url).searchParams, key = q.get('key') ?? ''; if (!CODE.test(q.get('room') ?? '') || !KEY.test(key)) return new Response(null, { status: 400 });
    if (request.method === 'POST') { this.bye(key); return new Response(null, { status: 204 }); } if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket') return new Response(null, { status: 426 });
    const { 0: theirs, 1: ours } = new (globalThis as any).WebSocketPair() as { 0: unknown; 1: Wire }; this.enter(ours, key, q.has('wait'), q.get('side') === '1' ? 1 : 0); return new Response(null, { status: 101, webSocket: theirs } as ResponseInit);
  }
  private enter(w: Wire, key: string, waits: boolean, like: number) {
    this.settle(); const mine = key ? [0, 1].findIndex(i => (this.seat(i)?.[1] ?? this.held[i])?.key === key) : -1, full = mine < 0 && !this.free(0) && !this.free(1), line = this.line;
    if (full && (!waits || line.length >= LINE)) { w.accept?.(); w.close(4001, 'full'); return; }
    const old = full && key ? line.find(([, p]) => p.key === key) : undefined, p: Page = { key, side: -1, n: old ? old[1].n : 1 + Math.max(0, ...[...this.pages.values()].map(o => o.n)), name: '', state: 'lobby', hid: 0, since: Date.now(), told: '' };
    this.state.acceptWebSocket(w); this.pages.set(w, p); this.keep(w); if (!full) { this.sit(w, p, mine >= 0 ? mine : this.free(like) ? like : 1 - like); return; } if (old) this.shut(old[0], 4006, 'again'); this.tell(); this.watch();
  }

  // ---------------------------------------------------------------- who is where
  private seat(side: number): [Wire, Page] | undefined { for (const e of this.pages) if (e[1].side === side) return e; return undefined; }
  private free(side: number) { return !this.seat(side) && !this.held[side]; }
  private get line() { return [...this.pages].filter(([, p]) => p.side === -1).sort((a, b) => a[1].n - b[1].n); }
  /** What has to outlive the sleep of the room. */
  private keep(w: Wire) { const p = this.pages.get(w); if (p) w.serializeAttachment(p); }
  private say(w: Wire | undefined, o: string | ArrayBuffer) { try { w?.send(o); } catch { /* it closes just now */ } }
  /** Out: the line is closed, and nothing that still comes from it counts. */
  private shut(w: Wire, code: number, why: string) { w.serializeAttachment({ side: -2 }); this.pages.delete(w); this.heard.delete(w); try { w.close(code, why); } catch { /* it is closed already */ } }

  private sit(w: Wire, p: Page, side: number) {
    const old = this.seat(side), other = this.seat(1 - side); if (this.held[side]) { clearTimeout(this.held[side]!.timer); this.held[side] = null; } if (old) this.shut(old[0], 4006, 'again'); p.side = side; p.told = ''; this.keep(w); this.say(w, '!' + JSON.stringify({ k: 'room', side, there: !!other })); this.say(other?.[0], '!{"k":"came"}'); this.tell();
  }
  /** Whoever waits longest gets a seat to which nobody has a right any more. */
  private settle() { for (const side of [0, 1]) if (this.free(side)) { const next = this.line[0]; if (next) this.sit(next[0], next[1], side); } }
  /** polite = it has said goodbye, else the line was cut: during a race the seat is kept for a while. */
  private left(w: Wire, polite: boolean) {
    const p = this.pages.get(w); if (!p) return; this.shut(w, 1000, 'bye'); if (p.side < 0) { this.tell(); return; } const side = p.side; this.say(this.seat(1 - side)?.[0], '!{"k":"gone"}');
    if (drives(p) && p.key && !polite) { this.held[side] = { key: p.key, name: p.name, state: p.state, timer: setTimeout(() => { this.held[side] = null; this.settle(); }, Room.times.held) }; this.tell(); } else { this.settle(); this.tell(); }
  }
  private bye(key: string) { if (key.length !== 16) return; for (const [w, p] of [...this.pages]) if (p.key === key) this.left(w, true); this.held.forEach((o, i) => { if (o?.key !== key) return; clearTimeout(o.timer); this.held[i] = null; this.settle(); this.tell(); }); }

  // ---------------------------------------------------------------- the line in front of the room
  /** Who waits hears who is in there, the two inside hear how many wait. Only when it is something new. */
  private tell() {
    const line = this.line, all = [0, 1].map(i => this.seat(i)?.[1] ?? this.held[i]).filter(o => !!o), names = all.map(o => o.name), racing = all.some(drives), once = (w: Wire, p: Page, o: object) => { const t = '!' + JSON.stringify(o); if (t === p.told) return; p.told = t; this.keep(w); this.say(w, t); };
    line.forEach(([w, p], ahead) => once(w, p, { k: 'full', names, racing, ahead })); for (const i of [0, 1]) { const s = this.seat(i); if (s && (line.length || s[1].told)) once(s[0], s[1], { k: 'line', n: line.length }); }
  }
  /** Somebody waits: is there a seat that nobody needs? */
  private watch() { this.looks ??= setInterval(() => { if (this.line.length) this.look(); else { clearInterval(this.looks); this.looks = undefined; } }, Room.times.look); }
  private look() {
    const now = Date.now(), T = Room.times; for (const i of [0, 1]) { const s = this.seat(i); if (!s || !this.line.length) continue; const [w, p] = s, last = Math.max(p.since, this.heard.get(w)?.at ?? 0, this.state.getWebSocketAutoResponseTimestamp(w)?.getTime() ?? 0); if ((p.hid && now - p.hid > (drives(p) ? T.gone : T.away)) || now - last > T.silent) { this.shut(w, 4008, 'away'); this.say(this.seat(1 - i)?.[0], '!{"k":"gone"}'); this.settle(); this.tell(); } }
  }

  // ---------------------------------------------------------------- what comes in
  webSocketMessage(w: Wire, data: string | ArrayBuffer) {
    const p = this.pages.get(w); if (!p) return; const now = Date.now(), n = typeof data === 'string' ? data.length : data.byteLength, h = this.heard.get(w) ?? { at: now, bytes: BYTES * BURST, talk: TALK * BURST }, dt = (now - h.at) / 1000; this.heard.set(w, h); h.at = now; h.bytes = Math.min(BYTES * BURST, h.bytes + dt * BYTES) - n; h.talk = Math.min(TALK * BURST, h.talk + dt * TALK) - 1;
    if (n > MOST) return this.throws(w, 1009, 'too long'); if (h.bytes < 0 || h.talk < 0) return this.throws(w, 4004, 'too much'); if (typeof data === 'string' && data[0] === '!') return this.about(w, p, data.slice(1)); if (p.side >= 0) this.say(this.seat(1 - p.side)?.[0], typeof data === 'string' ? '>' + data : data); if (this.line.length) this.watch();
  }
  /** Somebody who does not keep to the limits loses the seat at once. */
  private throws(w: Wire, code: number, why: string) { const side = this.pages.get(w)!.side; this.shut(w, code, why); if (side >= 0) this.say(this.seat(1 - side)?.[0], '!{"k":"gone"}'); this.settle(); this.tell(); }
  /** What a page tells about itself. Nobody else hears it, except those who wait for a seat. */
  private about(w: Wire, p: Page, text: string) { let o; try { o = JSON.parse(text); } catch { return; } if (o?.k !== 'me') return; p.name = cleanName(o.name); p.state = STATES.includes(o.at) ? o.at : 'lobby'; p.hid = o.seen === false ? p.hid || Date.now() : 0; this.keep(w); if (this.line.length) { this.tell(); this.watch(); } }
  webSocketClose(w: Wire, _code: number, _why: string, clean: boolean) { this.left(w, clean); }
  webSocketError(w: Wire) { this.left(w, false); }
}

/** Nobody comes here directly, only through functions/api/race.ts. */
export default { fetch: () => new Response(null, { status: 404 }) };
