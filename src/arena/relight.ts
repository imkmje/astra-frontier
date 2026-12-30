/**
 * 그림 장치를 돌려받은 뒤의 빛 되살리기. 휴대폰과 태블릿은 다른 앱에 다녀오면 그림 장치를 거두었다가 돌려준다.
 * 그림과 도형은 원본이 남아 있어 다시 올라가지만, 하늘에서 오는 둘레 빛은 장치 안에서만 구운 것이라 사라진다. 다시 굽지 않으면 전장이 판이 끝날 때까지 어둡다.
 */
import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';

export const skyOf = (name?: string): string => `${import.meta.env.BASE_URL}assets3d/hdri/${name ?? 'dry_cracked_lake'}_1k.hdr`;
interface Lit { renderer: THREE.WebGLRenderer; scene: THREE.Scene; bio: { hdri?: string } }
/** 하늘 그림을 다시 읽어 둘레 빛을 굽는다 (대개 기기에 남아 있어 금방 읽는다). 그 사이 판이 끝났거나 장치를 또 잃었으면 그만둔다 */
export async function relight(b3: object, live: () => boolean): Promise<boolean> {
  const b = b3 as Lit; let hdr: THREE.DataTexture;
  try { hdr = await new HDRLoader().loadAsync(skyOf(b.bio.hdri)); } catch { return false; } // 못 읽으면 어두운 채로라도 이어 한다
  if (!live()) { hdr.dispose(); return false; }
  hdr.mapping = THREE.EquirectangularReflectionMapping; const pm = new THREE.PMREMGenerator(b.renderer);
  b.scene.environment = pm.fromEquirectangular(hdr).texture; hdr.dispose(); pm.dispose(); return true;
}
