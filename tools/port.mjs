// Where the game is served while somebody works on it. PORT decides for the dev server (vite.config.ts), for its tools and for its tests, so that several worktrees can run side by side:
//   PORT=5201 npm run dev        PORT=5201 node tools/shot.mjs "/?film=150" shots/a.png
// BASE (or base= of a tool) wins: the address of a build, or of another computer.
const given = process.env.PORT; if (given && !(Number.isInteger(+given) && +given > 0 && +given < 65536)) throw new Error(`PORT=${given} is no port`);
export const PORT = given ? +given : 5199;
/** the finished build, `npm run preview` */
export const PREVIEW = given ? PORT : 5198;
export const BASE = process.env.BASE || `http://localhost:${PORT}/`;
/** the same without the last slash, for `HOST + '/test/x.html'` */
export const HOST = BASE.replace(/\/+$/, '');
