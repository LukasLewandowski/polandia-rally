/** The replay as a video file: the browser records the canvas and the sound of the synthesiser while the replay runs. Everything stays on this computer. */

/** What the browser may be able to write, the best first. MP4 opens everywhere, WebM is what is left. */
const KINDS = ['video/mp4;codecs=avc1.64002A,mp4a.40.2', 'video/mp4;codecs=avc1.64002A,opus', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
/** Longest side of the video, px; pictures per second; bits per pixel and picture (1920 x 1080: 12 Mbit/s). */
const SIDE = 1920, FPS = 60, BITS = .1;

const kind = () => typeof MediaRecorder === 'undefined' || !('captureStream' in HTMLCanvasElement.prototype) ? undefined : KINDS.find(k => MediaRecorder.isTypeSupported(k));
export const canFilm = () => kind() !== undefined;

/** Size of the video for a canvas of w x h: never larger than that, and even numbers, which H.264 asks for. */
export function videoSize(w: number, h: number): { w: number; h: number } { const k = Math.min(1, SIDE / Math.max(w, h)), even = (x: number) => Math.max(2, Math.round(x * k / 2) * 2); return { w: even(w), h: even(h) }; }

/** "Sto Zakrętów", "3:12.45" -> polandia-rally-sto-zakretow-3-12-45 */
export const videoName = (stage: string, time: string) => ['polandia-rally', stage, time].join(' ').replace(/ł/g, 'l').replace(/Ł/g, 'L').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export class VideoRecorder {
  private rec: MediaRecorder; private parts: Blob[] = []; private stream: MediaStream; private thrown = false; private sound: { stream: MediaStream; end(): void } | null; private done: (file: Blob | null) => void;
  private look = () => { const r = this.rec; if (document.hidden) { if (r.state === 'recording') r.pause(); } else if (r.state === 'paused') r.resume(); };

  /** done = the file, or null when nothing came of it. The canvas must keep its size from now on. Throws when the browser refuses. */
  constructor(canvas: HTMLCanvasElement, sound: { stream: MediaStream; end(): void } | null, done: (file: Blob | null) => void) {
    this.sound = sound; this.done = done; this.stream = canvas.captureStream(FPS);
    try {
      for (const t of sound?.stream.getAudioTracks() ?? []) this.stream.addTrack(t);
      const r = this.rec = new MediaRecorder(this.stream, { mimeType: kind(), videoBitsPerSecond: Math.round(canvas.width * canvas.height * FPS * BITS), audioBitsPerSecond: 192e3 });
      r.ondataavailable = e => { if (e.data.size) this.parts.push(e.data); }; r.onerror = e => { console.warn('video:', e); this.thrown = true; this.end(); }; r.onstop = () => this.close();
      r.start(1000); document.addEventListener('visibilitychange', this.look);   // a page that nobody sees draws nothing: the video waits as the replay does
    } catch (e) { this.free(); throw e; }
  }
  /** The replay is over, or somebody has had enough: what there is becomes the file. */
  end() { if (this.rec.state !== 'inactive') this.rec.stop(); }
  /** The page goes away: no file. */
  drop() { this.thrown = true; this.end(); }
  private free() { document.removeEventListener('visibilitychange', this.look); for (const t of this.stream.getTracks()) t.stop(); this.sound?.end(); this.sound = null; }
  private close() { this.free(); const p = this.parts; this.parts = []; this.done(this.thrown || !p.length ? null : new Blob(p, { type: this.rec.mimeType.split(';')[0] })); }
}

/** Hands the file to the downloads of the browser. */
export function saveFile(file: Blob, name: string) {
  const a = document.createElement('a'), url = URL.createObjectURL(file); a.href = url; a.download = `${name}.${file.type === 'video/mp4' ? 'mp4' : 'webm'}`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60e3);
}
