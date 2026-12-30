/** The way into a room of the online race (worker/rooms.ts): GET api/race?room=CODE&key=… opens a line, POST with the same address says goodbye. Everything that cannot be a room ends here and wakes none. */
import { CODE, KEY } from '../../src/net/code.ts';

interface Rooms { idFromName(name: string): unknown; get(id: unknown): { fetch(r: Request): Promise<Response> } }
export interface Env { ROOMS?: Rooms }

export async function onRequest({ request, env }: { request: Request; env: Env }): Promise<Response> {
  const no = (status: number) => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } }), u = new URL(request.url), code = u.searchParams.get('room') ?? '', from = request.headers.get('origin');
  if (from !== null && from !== u.origin) return no(403); if (!CODE.test(code) || !KEY.test(u.searchParams.get('key') ?? '')) return no(404); if (request.method !== 'POST' && (request.method !== 'GET' || request.headers.get('upgrade')?.toLowerCase() !== 'websocket')) return no(426); if (!env.ROOMS) return no(503);
  try { return await env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(request); } catch (e) { console.error(e); return no(503); }                 // the free plan is used up for today
}
