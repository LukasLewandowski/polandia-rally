/** The way to the table of the world (functions/api/scores.ts). Nothing here throws, and nobody gets to see an error: without the server the game has its own list, and the run is sent another time. */
import type { RunResult } from '../types';
import { BOARDS } from './boards.ts';
import { PODIUM, TOP, cut, tagOf, type Best, type Board, type Post } from './rules.ts';

/** Beside the page of the game, or the full address of a table somewhere else. */
const URL = 'api/scores';
const KEY = 'trollvei84.world', PATIENCE = 4000, FRESH = 60e3;

/** best: milliseconds of the best run that the table knows, by board and name; wait: runs that could not be sent. */
interface Memory { best: Record<string, number>; wait: Post[] }
const read = (): Memory => { try { const o = JSON.parse(localStorage.getItem(KEY) ?? '{}'); return { best: o.best && typeof o.best === 'object' ? o.best : {}, wait: Array.isArray(o.wait) ? o.wait : [] }; } catch { return { best: {}, wait: [] }; } };
const write = (m: Memory) => { try { localStorage.setItem(KEY, JSON.stringify(m)); } catch { try { localStorage.setItem(KEY, JSON.stringify({ ...m, wait: [] })); } catch { /* private window */ } } };

/** Number of the physics that a run was driven with, from its record (src/game/record.ts). */
export function boardOf(record: string): number { const b = atob(record.slice(0, 4).replace(/-/g, '+').replace(/_/g, '/')); return b.charCodeAt(1) + 256 * b.charCodeAt(2); }

/** Number of the table of a stage with a car, each on its own ground; −1 = there is none. Known without loading the stage. */
export const boardFor = (stage: string, car: string) => BOARDS.find(b => b[1] === stage && b[2] === car)?.[0] ?? -1;

/** Where the table comes from; the tests of the interface put another one in its place. */
export interface Table { get(board: number): Promise<Board | null>; /** the first lines of every table */ all(): Promise<Best[] | null>; post(run: Post): Promise<Board | 'refused' | null>; remove(id: string): Promise<boolean> }

const ask = async (path: string, o: RequestInit = {}): Promise<{ status: number; body: any } | null> => {
  try { const r = await fetch(URL + path, { ...o, signal: AbortSignal.timeout(PATIENCE), credentials: 'omit' }), json = (r.headers.get('content-type') ?? '').includes('json'); return json ? { status: r.status, body: await r.json() } : null; } catch { return null; }
}, good = (b: any): b is Board => !!b && Array.isArray(b.top) && Array.isArray(b.hist) && Number.isFinite(b.n);
export const server: Table = {
  async get(board) { const r = await ask('?board=' + board); return r?.status === 200 && good(r.body) ? r.body : null; },
  async all() { const r = await ask('?all=1'), t = r?.body?.tables; return r?.status === 200 && Array.isArray(t) && t.every(b => Array.isArray(b?.top) && Number.isFinite(b.n)) ? t : null; },
  async post(run) { const r = await ask('', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(run) }); return r?.status === 200 && good(r.body) ? r.body : r?.status === 400 ? 'refused' : null; },
  async remove(id) { const r = await ask('', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) }); return r?.status === 200; },
};

export class Scores {
  /** the table as it was last seen, for the board that the game drives on */
  table: Board | null = null; private at = -1e9; private asking: Promise<Board | null> | null = null;
  /** the first lines of all tables, and the other tables that were looked at */ private every: Best[] | null = null; private everyAt = -1e9; private seen = new Map<number, { b: Board; at: number }>();
  private from: Table; /** number of the physics; −1 = not known yet */ board: number;
  constructor(from: Table, board = -1) { this.from = from; this.board = board; }

  /** Milliseconds of the best run of this driver in the table; null = none. */
  best(name: string, board = this.board): number | null { return read().best[board + ' ' + name] ?? null; }
  /** Something of this browser stands in the table, or is on its way. */
  get any() { const m = read(); return m.wait.length > 0 || Object.keys(m.best).length > 0; }
  tag(id: string, name: string) { return tagOf(id, name); }

  /** The table, not older than a minute. Runs that are still waiting go first. */
  async load(): Promise<Board | null> {
    if (this.board < 0) return null; if (this.table && performance.now() - this.at < FRESH) return this.table;
    return this.asking ??= (async () => { const b = await this.flush() ?? await this.from.get(this.board); if (b) this.keep(b); return b; })().finally(() => { this.asking = null; });
  }
  /** Any table, not older than a minute. */
  async look(board: number): Promise<Board | null> {
    if (board === this.board) return this.load(); if (board < 0) return null; const old = this.seen.get(board); if (old && performance.now() - old.at < FRESH) return old.b;
    const b = await this.from.get(board); if (b) this.seen.set(board, { b, at: performance.now() }); return b;
  }
  /** The first lines of every table in which somebody stands, one question for all of them. null = not reachable. */
  async all(): Promise<Best[] | null> {
    if (read().wait.length) await this.load(); if (!this.every || performance.now() - this.everyAt > FRESH) { const b = await this.from.all(); if (!b) return null; this.every = b; this.everyAt = performance.now(); }
    const t = this.table; return t && performance.now() - this.at < FRESH ? [...this.every.filter(b => b.board !== t.board), { board: t.board, n: t.n, top: t.top.slice(0, PODIUM) }] : this.every;   // the own run of a moment ago may not be in there yet
  }
  /** A run has come to the finish. Only the best one of every name is sent. The table comes back as soon as it is there, null = not reachable. */
  async send(r: RunResult, id: string, name: string, gear: 'auto' | 'manual', help: number): Promise<Board | null> {
    if (!r.record || r.splits.length !== 3) return this.load(); const board = boardOf(r.record); if (board !== this.board) { this.board = board; this.table = null; }
    const run: Post = { board, id, name, time: cut(r.time), splits: r.splits.map(cut), pen: Math.round(r.penalties), top: r.topSpeed, gear, help: Math.round(help * 100), record: r.record };
    const put = () => { const m = read(), old = Math.min(m.best[board + ' ' + name] ?? Infinity, ...m.wait.filter(w => w.board === board && w.name === name).map(w => w.time)); if (run.time >= old) return false; m.wait = [...m.wait.filter(w => w.board === board && w.name !== name), run].slice(-3); write(m); this.at = -1e9; return true; };
    put(); const b = await this.load(); return b && this.lost(b, id, name) && put() ? this.load() : b;
  }
  /** The best run of this driver should stand among the first hundred and does not: the table was emptied or the line was taken out. Then the next run counts as the first one again. */
  lost(b: Board, id: string, name: string): boolean { const m = read(), k = b.board + ' ' + name, t = m.best[k], tag = tagOf(id, name); if (t === undefined || (b.top.length >= TOP && t >= b.top[TOP - 1].time) || b.top.some(l => l.tag === tag)) return false; delete m.best[k]; write(m); return true; }
  /** Sends what is waiting. */
  private async flush(): Promise<Board | null> {
    let last: Board | null = null; for (const run of read().wait) { const b = await this.from.post(run); if (!b) return last; const m = read(); m.wait = m.wait.filter(w => w.record !== run.record); if (b !== 'refused') { m.best[run.board + ' ' + run.name] = run.time; if (run.board === this.board) last = b; } write(m); } return last;
  }
  private keep(b: Board) { this.table = b; this.at = performance.now(); }
  /** All runs of this browser out of the table. */
  async remove(id: string): Promise<boolean> { const ok = await this.from.remove(id); if (ok) { write({ best: {}, wait: [] }); this.at = this.everyAt = -1e9; this.seen.clear(); } return ok; }
}
