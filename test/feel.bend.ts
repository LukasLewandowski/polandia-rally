/** Too fast into a bend: what still helps? Somebody with keys comes along straight on, holds the key from t = 0 on and does something with the feet, on an endless plane. Metres forward until the way of the car (not its nose) has turned by 30° and by 60°: that is the road one needs.
 *    node test/feel.bend.ts [help=.5] [v=70,100] [car=varg-r4,rev,elg,jerv] [ground=tarmac] [set=p.tarmac.mu:.95,h.cling:0]     every car in a process of its own
 * slide = largest angle between the nose and the way until 60°; km/h = speed then. over = the key is let go at 60°: how far the tail swings over to the other side; back = seconds until the slide is under 3°
 * What has to be so: brake and key 30° in at most 90 % and 60° in at most 80 % of the metres with the foot off, handbrake for half a second and then gas 60° in fewer of them, and neither spins; `goals` says it, cars.test.ts holds it. */
// @ts-nocheck – runs in Node, and the project does without the types of Node
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { CARS, MODEL } from '../src/content/cars.ts';
import { Car } from '../src/physics/car.ts';
import { Driver, newInput } from '../src/physics/driver.ts';
import { carOn, DT, HZ } from '../src/physics/params.ts';
import { change } from './feel.people.ts';
import { wide } from './feel.slides.ts';

const D = 180 / Math.PI, clamp = (x: number, a: number, b: number) => x < a ? a : x > b ? b : x, f = (x: number, n = 0, w = 5) => (Number.isFinite(x) ? x.toFixed(n) : '–').padStart(w);
/** What the feet do; the key is held all the time. */
export const FEET: Record<string, (t: number, i: any) => void> = {
  'foot off': () => {},
  'full throttle': (t, i) => { i.throttle = 1; },
  'brake held': (t, i) => { i.brake = 1; },
  'brake .5 s, then gas': (t, i) => { i.brake = t < .5 ? 1 : 0; i.throttle = t > .7 ? 1 : 0; },
  'handbrake .5 s, then gas': (t, i) => { i.handbrake = t < .5 ? 1 : 0; i.throttle = t > .7 ? 1 : 0; },
  'handbrake held': (t, i) => { i.handbrake = 1; },
};
export interface Way { a: number; b: number; t: number; v: number; slide: number; over: number; back: number; spin: boolean }
/** km/h; `loose` = share of loose dirt, .35 = between the worn tracks and what lies beside them, as in grounds.test.ts */
export function into(v: number, feet: string, help = .5, ground = 'tarmac', loose = ground === 'tarmac' ? 0 : .35): Way {
  const T = wide(), c = new Car(T, carOn(ground)), d = new Driver(c), i = newInput(), m = { analogSteer: false, analogPedals: true, help, gearbox: 'auto' as const }; T.ground = (s, q, o) => { o.dirt = loose; }; v /= 3.6; c.place(0, 0, 0, v); T.car = c;
  for (let k = 0; k < HZ; k++) { i.throttle = clamp((v - c.speed) * .35 + .03 + .0004 * v * v, 0, 1); c.step(d.step(i, m)); } m.analogPedals = false;
  const y0 = c.pos[1], r: Way = { a: NaN, b: NaN, t: NaN, v: NaN, slide: 0, over: 0, back: NaN, spin: false }; let way = 0, last = Math.atan2(c.vel[0], c.vel[1]), sign = 1, free = false;
  for (let k = 0; k < 9 * HZ; k++) {
    const t = k * DT; i.steer = i.throttle = i.brake = i.handbrake = 0; if (!free) { i.steer = 1; FEET[feet](t, i); } else i.throttle = .6; c.step(d.step(i, m));
    const V = Math.hypot(c.vel[0], c.vel[1]); if (V < 2) break; const at = Math.atan2(c.vel[0], c.vel[1]), slide = Math.atan2(-c.sideSpeed, c.speed) * D; way += Math.atan2(Math.sin(at - last), Math.cos(at - last)) * D; last = at; if (Math.abs(slide) > 90) r.spin = true;
    if (!free) { if (Math.abs(slide) > r.slide) { r.slide = Math.abs(slide); sign = Math.sign(slide); } if (!(r.a === r.a) && way > 30) r.a = c.pos[1] - y0; if (way > 60) { r.b = c.pos[1] - y0; r.t = t; r.v = V * 3.6; free = true; } }
    else { r.over = Math.max(r.over, -slide * sign); if (Math.abs(slide) > 3) r.back = NaN; else if (!(r.back === r.back)) r.back = t - r.t; if (t > r.t + 3) break; }
  } return r;
}
/** The three things that a bend has to give, for one speed. */
export function goals(v: number, help = .5, ground = 'tarmac') {
  const off = into(v, 'foot off', help, ground), brake = into(v, 'brake held', help, ground), hand = into(v, 'handbrake .5 s, then gas', help, ground);
  return { off, brake, hand, a: brake.a / off.a, b: brake.b / off.b, h: hand.b / off.b, good: brake.a <= .9 * off.a && brake.b <= .8 * off.b && !brake.spin && hand.b < off.b && !hand.spin && hand.over < 6 };
}

if (process.argv[1]?.endsWith('feel.bend.ts')) {
  const o: any = {}; for (const a of process.argv.slice(2)) { const i = a.indexOf('='); o[a.slice(0, i)] = a.slice(i + 1); }
  if (!process.env.BEND) for (const id of (o.car ?? CARS.map(c => c.id).join()).split(',')) await new Promise(done => spawn(process.execPath, [fileURLToPath(import.meta.url), ...process.argv.slice(2)], { env: { ...process.env, BEND: '1', RALLY_CAR: id }, stdio: 'inherit' }).on('exit', done));
  else {
    change(o.set); const help = +(o.help ?? .5), ground = o.ground ?? 'tarmac', p = carOn(ground); console.log(`\n${MODEL.texts.name}, ${ground} ${p.tarmac.mu.toFixed(2)}, steering help ${help}\n                                    30°    60° forward   of foot off     after   km/h  slide │ key let go: over  back`);
    for (const v of (o.v ?? '70,100').split(',').map(Number)) { const off = into(v, 'foot off', help, ground); for (const n of Object.keys(FEET)) { const q = into(v, n, help, ground); console.log(`${f(v, 0, 4)} km/h  ${n.padEnd(24)} ${f(q.a, 1)} ${f(q.b, 1, 6)} m   ${f(100 * q.a / off.a, 0, 5)} ${f(100 * q.b / off.b, 0, 5)} %   ${f(q.t, 1)} s  ${f(q.v, 0, 5)}  ${f(q.slide, 0, 4)}° │ ${f(q.over, 0, 14)}° ${f(q.back, 1)} s${q.spin ? '   turns round' : ''}`); }
      const g = goals(v, help, ground); console.log(`           ${g.good ? 'as it has to be' : `NOT as it has to be: brake ${f(100 * g.a, 0, 0)} (90) and ${f(100 * g.b, 0, 0)} (80) %, handbrake ${f(100 * g.h, 0, 0)} (100) %, over ${f(g.hand.over, 0, 0)}° (6)`}`); }
  }
}
