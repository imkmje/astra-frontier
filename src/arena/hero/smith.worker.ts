/** 모형을 짓는 일꾼. 화면과 다른 줄에서 일하므로, 짓는 동안에도 고르기 화면과 불러오기 화면이 멈추지 않는다 */
import { crate, freight, type Job, type Reply } from './cargo';
import { beastSuit } from './beasts';
import { tailor } from './index';
import { loadSimplifier, slim } from './lean';
import { loadRig } from './rig';
import { bakeReel } from './troops';

const post = self as unknown as { postMessage(m: Reply, t: Transferable[]): void };
async function make(j: Job): Promise<Reply> {
  if (j.kind === 'beast') { const Z = await loadSimplifier(), full = beastSuit(j.id, j.fine, false), s = Z ? slim(full, Z, j.error) : full; return { n: j.n, body: { geo: crate(s.geo), shade: s.shade && crate(s.shade), looks: s.looks!, tris: s.tris } }; }
  const R = await loadRig(j.rig);
  if (j.kind === 'reel') { const { tex, ...r } = bakeReel(R, j.id), rows = tex.image.data as unknown as Float32Array; tex.dispose(); return { n: j.n, film: { ...r, rows } }; }
  const Z = await loadSimplifier(), full = tailor(R, j.id, j.fine), s = Z ? slim(full, Z, j.error) : full;
  return { n: j.n, body: { geo: crate(s.geo), shade: s.shade && crate(s.shade), looks: s.looks!, tris: s.tris } };
}
self.onmessage = (e: MessageEvent<Job>) => { make(e.data).catch((x): Reply => ({ n: e.data.n, fail: String(x) })).then((r) => post.postMessage(r, freight(r))); };
