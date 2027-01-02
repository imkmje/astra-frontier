import type { HeroKey } from './heroes';

/** 가로 초상(public/portraits/wide)에서 얼굴이 놓인 가로 자리 (왼쪽 끝 0, 오른쪽 끝 1). 영웅 고르기 화면이 얼굴을 같은 자리에 맞출 때 쓴다. 챙 넓은 모자나 두건은 왼쪽의 글에 닿지 않게 조금 작게 적어 오른쪽으로 민다 */
export const FACE_X: Record<HeroKey, number> = {
  velo: 0.545, lennox: 0.58, charon: 0.65, halvar: 0.69, ion: 0.69, teres: 0.51, zarkan: 0.58, exmachina: 0.69, bran: 0.53, skadi: 0.55,
  cecilia: 0.68, tonica: 0.7, ursha: 0.59, valkyrie07: 0.63, fornax: 0.77, grida: 0.72, kshir: 0.61, canon: 0.7, orr: 0.53, loco: 0.53,
  nox: 0.51, ruen: 0.71, vespa: 0.56, kecht: 0.72, janu: 0.73, ironclad: 0.62, miro: 0.73, silla: 0.48, seraph: 0.61, odra: 0.54,
  oyeon: 0.45, helia: 0.7, selin: 0.56, aurea: 0.69, borea: 0.58, igna: 0.67, logan: 0.59, morgan: 0.57, veil: 0.73, marta: 0.77,
  volkova: 0.7, arche: 0.57, echo: 0.65, evan: 0.615, grit: 0.68, linnea: 0.6, maren: 0.63, magna: 0.67, aster: 0.61, rien: 0.63,
  kaya: 0.7, muyoung: 0.69, sigur: 0.77, viator: 0.69, nadir: 0.69, velken: 0.79, lethe: 0.78, hagen: 0.64, ivar: 0.73, meridia: 0.72, nubi: 0.68, rael: 0.7, riko: 0.635, doha: 0.64, arae: 0.7, vesper: 0.675, tarae: 0.7, tamar: 0.66, calix: 0.73, mos: 0.53, dor: 0.72, rahun: 0.545, irma: 0.53,
};
