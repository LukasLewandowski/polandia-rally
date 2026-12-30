/** Which stage and which car a page is about: ?stage=ID and ?car=ID in its address, else what was driven last, else FIRST. Decided once, when the page loads; another choice is another page.
 *
 *  Imports nothing, because everything that is worked out from a stage or a car while the modules load comes after it. Runs without a window too: in Node (tests, tools, the server) and in the audio thread the first ones count,
 *  in Node RALLY_STAGE=ID and RALLY_CAR=ID choose others:  RALLY_STAGE=other node test/physics.test.ts */
export type Kind = 'stage' | 'car';

/** What somebody drives who has not chosen anything yet. Not the first entries of the lists: their place decides the names of the saved times (keys.ts), so they stay where they are. */
export const FIRST: Record<Kind, string> = { stage: 'salmopol', car: 'jerv' };

const KEY = 'trollvei84.last', store = () => { try { return typeof localStorage === 'object' ? localStorage : null; } catch { return null; } };
/** Parameters of tests and pictures: such an address says everything itself, whatever was driven before. */
const TESTS = ['film', 'shot', 's', 'auto', 'keys', 'step', 'test'];

/** The memory is for people who play. On the page of a race the address counts, or two would drive on two stages. */
const plays = (u: URL) => !/\/test\//.test(u.pathname) && !TESTS.some(k => u.searchParams.has(k)) && !u.searchParams.has('race');
function last(): Partial<Record<Kind, string>> { try { const o = JSON.parse(store()?.getItem(KEY) ?? '{}'); return o && typeof o === 'object' ? o : {}; } catch { return {}; } }
function remember(kind: Kind, id: string) { try { store()?.setItem(KEY, JSON.stringify({ ...last(), [kind]: id })); } catch { /* private window */ } }

type Entry = { id: string };
/** The entry of `all` that the page with this address is about. */
export function meant<T extends Entry>(u: URL, kind: Kind, all: readonly T[]): T {
  const find = (id: unknown) => all.find(q => q.id === id); return find(u.searchParams.get(kind)) ?? (plays(u) ? find(last()[kind]) ?? find(FIRST[kind]) : undefined) ?? all[0];
}
/** The one of this page. */
export function choose<T extends Entry>(kind: Kind, all: readonly T[]): T {
  const here = typeof location === 'object' && location?.href; if (!here) { const id = (globalThis as any).process?.env?.[`RALLY_${kind.toUpperCase()}`]; if (!id) return all[0]; const q = all.find(e => e.id === id); if (!q) throw new Error(`no ${kind} "${id}", only ${all.map(e => e.id).join(', ')}`); return q; }
  const u = new URL(here), id = u.searchParams.get(kind), q = meant(u, kind, all); if (id !== null) { if (id !== q.id) console.warn(`no ${kind} "${id}", only ${all.map(e => e.id).join(', ')}`); else if (plays(u)) remember(kind, id); } return q;
}
