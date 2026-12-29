// @ts-nocheck
/** Does the bent body still hold together (src/content/shape.ts)? For each car the outside is drawn from the side and from behind, at rest and bent, 4 mm a point: whatever is seen on the bent car must be seen on the VARG too. A sheet from below that comes through the paint is a black slit in the picture.
 * node test/shape.test.ts [car …] */
import { spawnSync } from 'node:child_process'; import { readFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url'; import { parsePack } from '../src/core/pack.ts'; import { bend } from '../src/content/shape.ts';
if (!process.env.SHAPE_OF) {
  const { CARS } = await import('../src/content/cars.ts'), want = process.argv.slice(2); let bad = 0;
  for (const id of want.length ? want : Object.values(CARS).map((c: any) => c.id)) { const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url)], { env: { ...process.env, RALLY_CAR: id, SHAPE_OF: id }, encoding: 'utf8' }); process.stdout.write(r.stdout); if (r.status) { bad++; if (!/BAD/.test(r.stdout)) process.stdout.write(r.stderr); } }
  console.log(bad ? `${bad} cars with faults` : 'all fine'); process.exit(bad ? 1 : 0);
}
let wrong = 0; const ok = (name: string, good: boolean, note = '') => { if (!good) wrong++; console.log(`  ${good ? 'ok  ' : 'BAD '} ${process.env.SHAPE_OF!.padEnd(8)} ${name.padEnd(58)} ${note}`); };
{ let off = 0, fold = 0; for (let x = -.6; x <= .6; x += .1) for (let y = -.45; y <= .45; y += .05) for (let z = .3; z <= 1.4; z += .1) { const q = bend(x, y, z); off = Math.max(off, Math.hypot(q[0] - x, q[1] - y, q[2] - z)); }
  for (let x = 0; x < .9; x += .1) for (let z = .2; z < 1.5; z += .05) { let last = -9; for (let y = -2; y < 2.1; y += .02) { const q = bend(x, y, z)[1]; if (q <= last) fold++; last = q; } }
  ok('the room around the driver stays where it is', off < 1e-9, `${(off * 1000).toFixed(1)} mm`); ok('nothing folds over itself along the car', !fold, `${fold} places`); }
const raw=readFileSync(new URL('../public/assets/car/exterior.pack',import.meta.url)); const P:any=parsePack(new Uint8Array(raw)); const get=async(k:string)=>new Uint8Array(await P.bytes(k)).slice();
const vb=await get('vb'), ibb=await get('ib'), body=P.meta.nodes.find((n:any)=>n.name==='body'), U=new Uint16Array(vb.buffer), ib=new Uint32Array(ibb.buffer), n=vb.length/20;
const A=new Float32Array(n*3),B=new Float32Array(n*3); for(let i=0;i<n;i++){const p=[0,1,2].map(k=>body.lo[k]+body.size[k]*U[i*10+k]/65535),q=[0,0,0];bend(p[0],p[1],p[2],q);A.set(p,i*3);B.set(q,i*3);}
const S=.004,W=1250,H=420; const T:any[]=[]; for(const d of body.draws) if(!d.lod&&!/glass|sticker|mirror/.test(d.name??'')) for(let i=d.first;i<d.first+d.count;i+=3) T.push([ib[i],ib[i+1],ib[i+2],d.name]);
const views: any = { side: [1, 2, 0, 1], back: [0, 2, 1, -1] };
for(const [name,[a,b,c,s]] of Object.entries(views) as any){ const ob=b===0?-1:-.05, oa=-2.5;
 const ras=(V:Float32Array)=>{const Z=new Float32Array(W*H*(b===0?2:1)).fill(-9),I=new Int32Array(Z.length).fill(-1),h=Z.length/W; T.forEach((t,k)=>{const g=(v:number)=>[(V[v*3+a]-oa)/S,(V[v*3+b]-ob)/S,V[v*3+c]*s],p=g(t[0]),q=g(t[1]),r=g(t[2]),ar=(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);if(Math.abs(ar)<1e-6)return;
  for(let j=Math.max(0,Math.ceil(Math.min(p[1],q[1],r[1])));j<=Math.min(h-1,Math.max(p[1],q[1],r[1]));j++)for(let i=Math.max(0,Math.ceil(Math.min(p[0],q[0],r[0])));i<=Math.min(W-1,Math.max(p[0],q[0],r[0]));i++){const u=((i-p[0])*(r[1]-p[1])-(j-p[1])*(r[0]-p[0]))/ar,v=((q[0]-p[0])*(j-p[1])-(q[1]-p[1])*(i-p[0]))/ar;if(u<0||v<0||u+v>1)continue;const z=p[2]+u*(q[2]-p[2])+v*(r[2]-p[2]),m=j*W+i;if(z>Z[m]){Z[m]=z;I[m]=k;}}});return {Z,I};};
 const R=ras(A),N=ras(B),cl=new Map<string,any>(); for(let m=0;m<N.I.length;m++){const k=N.I[m];if(k<0)continue;const t=T[k],i=m%W,j=(m-i)/W; const g=(v:number)=>[(B[v*3+a]-oa)/S,(B[v*3+b]-ob)/S],p=g(t[0]),q=g(t[1]),r=g(t[2]),ar=(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]),u=((i-p[0])*(r[1]-p[1])-(j-p[1])*(r[0]-p[0]))/ar,v=((q[0]-p[0])*(j-p[1])-(q[1]-p[1])*(i-p[0]))/ar,w=1-u-v,rest=[0,1,2].map(x=>A[t[0]*3+x]*w+A[t[1]*3+x]*u+A[t[2]*3+x]*v),x=Math.round((rest[a]-oa)/S),y=Math.round((rest[b]-ob)/S);let hid=1e9;for(let e=-1;e<2;e++)for(let f=-1;f<2;f++){const z=R.Z[(y+e)*W+x+f];hid=Math.min(hid,(z??-9)-rest[c]*s);} if(hid>.0015&&hid<.06){const key=`${t[3]} y${rest[1].toFixed(1)} z${rest[2].toFixed(1)}`+(c===0?'':` x${rest[0].toFixed(1)}`),o=cl.get(key)??{n:0,h:0};o.n++;o.h=Math.max(o.h,hid);cl.set(key,o);}}
 const l = [...cl].filter(e => e[1].n > 7).sort((x, y) => y[1].n - x[1].n), sum = l.reduce((s, e) => s + e[1].n, 0); ok(`${name}: no sheet comes through another`, !sum, `${sum} places${l.slice(0, 3).map(([k, o]: any) => `, ${k}: ${o.n}`).join('')}`); }
process.exit(wrong ? 1 : 0);
