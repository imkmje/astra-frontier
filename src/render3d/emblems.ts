/**
 * 4.39 사령관 문장: 초상화의 상징(헬리아의 햇살, 그리트의 렌치, 모건의 표시등 세 줄 …)을
 * 그 사령관의 모든 병력 윗면에 작게 붙인다. 위에서 내려다보는 전장에서 "누구 부대인지"가 모양으로도 보이게.
 * 모양은 [-1, 1] 평면에 그린 2D 도형 → 얇게 뽑아 윗면에 눕힌다.
 */
import * as THREE from 'three';

type Draw = () => THREE.Shape[];

function poly(pts: Array<[number, number]>, holes: Array<Array<[number, number]>> = []): THREE.Shape {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const h of holes) s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
  return s;
}
function disc(r: number, cx = 0, cy = 0): THREE.Shape {
  const s = new THREE.Shape(); s.absarc(cx, cy, r, 0, Math.PI * 2, false); return s;
}
function ring(r1: number, r0: number, cx = 0, cy = 0, sx = 1): THREE.Shape {
  const s = new THREE.Shape(); s.absellipse(cx, cy, r1 * sx, r1, 0, Math.PI * 2, false, 0);
  const h = new THREE.Path(); h.absellipse(cx, cy, r0 * sx, r0, 0, Math.PI * 2, true, 0); s.holes.push(h);
  return s;
}
/** 부분 고리(호): a0→a1 라디안 */
function arc(r1: number, r0: number, a0: number, a1: number, cx = 0, cy = 0): THREE.Shape {
  const s = new THREE.Shape();
  s.absarc(cx, cy, r1, a0, a1, false);
  s.absarc(cx, cy, r0, a1, a0, true);
  s.closePath();
  return s;
}
/** 가운데 (cx,cy), 폭 w, 높이 h, 회전 rot 인 막대 */
function bar(cx: number, cy: number, w: number, h: number, rot = 0): THREE.Shape {
  const c = Math.cos(rot), s = Math.sin(rot);
  const p = (x: number, y: number): [number, number] => [cx + x * c - y * s, cy + x * s + y * c];
  return poly([p(-w / 2, -h / 2), p(w / 2, -h / 2), p(w / 2, h / 2), p(-w / 2, h / 2)]);
}
function star(n: number, ro: number, ri: number, hole = 0, rot = Math.PI / 2): THREE.Shape {
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < n * 2; i++) {
    const a = rot + (i * Math.PI) / n, r = i % 2 ? ri : ro;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  const s = poly(pts);
  if (hole > 0) { const h = new THREE.Path(); h.absarc(0, 0, hole, 0, Math.PI * 2, true); s.holes.push(h); }
  return s;
}
function gear(n: number, ro: number, ri: number, hole: number): THREE.Shape {
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, d = Math.PI / n;
    for (const [aa, r] of [[a - d * 0.5, ri], [a - d * 0.35, ro], [a + d * 0.35, ro], [a + d * 0.5, ri], [a + d, ri]] as const)
      pts.push([Math.cos(aa) * r, Math.sin(aa) * r]);
  }
  const s = poly(pts); const h = new THREE.Path(); h.absarc(0, 0, hole, 0, Math.PI * 2, true); s.holes.push(h);
  return s;
}
const chevron = (y: number, w = 0.9, t = 0.28, dip = 0.5): THREE.Shape =>
  poly([[-w, y + dip], [0, y], [w, y + dip], [w, y + dip - t], [0, y - t], [-w, y + dip - t]]);

/** 사령관 id → 문장 모양 (초상화에서 가져온 상징) */
export const EMBLEMS: Record<string, Draw> = {
  // 가슴의 날개 달린 휘장
  ironclad: () => [chevron(-0.35, 1, 0.3, 0.55), chevron(0.15, 0.7, 0.26, 0.4), poly([[0, 0.95], [0.22, 0.7], [0, 0.45], [-0.22, 0.7]])],
  // 궤도 강하: 아래로 꽂히는 화살
  valkyrie07: () => [poly([[-0.3, 0.95], [0.3, 0.95], [0.3, 0.05], [0.8, 0.05], [0, -0.95], [-0.8, 0.05], [-0.3, 0.05]])],
  // 요새 방패
  logan: () => [poly([[-0.85, 0.85], [0.85, 0.85], [0.85, 0.05], [0, -0.95], [-0.85, 0.05]], [[[-0.2, 0.55], [0.2, 0.55], [0.2, -0.25], [-0.2, -0.25]]])],
  // 목깃의 하늘색 표시등 세 줄
  morgan: () => [bar(0, 0.55, 1.6, 0.3), bar(0, 0, 1.6, 0.3), bar(0, -0.55, 1.6, 0.3)],
  // 비행 헬멧과 날개
  seraph: () => [
    poly([[-0.15, 0.1], [-1, 0.45], [-0.9, 0.15], [-0.25, -0.2]]), poly([[0.15, 0.1], [1, 0.45], [0.9, 0.15], [0.25, -0.2]]),
    ring(0.4, 0.22, 0, 0.05), poly([[-0.12, -0.3], [0.12, -0.3], [0, -0.9]]),
  ],
  // 보랏빛 생체 물방울
  selin: () => {
    const d = new THREE.Shape();
    d.moveTo(0, 0.95);
    d.bezierCurveTo(0.2, 0.5, 0.7, 0.15, 0.7, -0.3);
    d.absarc(0, -0.3, 0.7, 0, -Math.PI, true);
    d.bezierCurveTo(-0.7, 0.15, -0.2, 0.5, 0, 0.95);
    d.holes.push(new THREE.Path([new THREE.Vector2(-0.2, -0.25), new THREE.Vector2(0, -0.6), new THREE.Vector2(0.2, -0.25)]));
    return [d];
  },
  // 두건 속 두 눈
  echo: () => [poly([[0, 0.95], [0.8, -0.2], [0.65, -0.9], [-0.65, -0.9], [-0.8, -0.2]],
    [[[-0.42, -0.2], [-0.12, -0.2], [-0.15, -0.38], [-0.38, -0.38]], [[0.12, -0.2], [0.42, -0.2], [0.38, -0.38], [0.15, -0.38]]])],
  // 어깨의 말굽 자석
  magna: () => [arc(0.85, 0.42, 0, Math.PI, 0, -0.05), bar(-0.635, -0.45, 0.43, 0.8), bar(0.635, -0.45, 0.43, 0.8)],
  // 일식: 검은 원과 금빛 코로나
  nox: () => [ring(0.62, 0.48), star(12, 0.98, 0.66, 0.6)],
  // 시계 고리와 엇갈린 두 바늘 (접힌 시간). 4.73.1: 모래시계 두 삼각이 위에서 보면 눈 두 개처럼 보여 바늘로 바꿨다
  orr: () => [ring(0.95, 0.76), bar(0, 0.27, 0.2, 0.62), bar(0.2, -0.14, 0.17, 0.5, Math.PI / 3), bar(0, 0.84, 0.14, 0.22)],
  // 겹눈: 육각 고리와 가운데 눈
  arche: () => [
    poly(Array.from({ length: 6 }, (_, i): [number, number] => [Math.cos(i * Math.PI / 3) * 0.95, Math.sin(i * Math.PI / 3) * 0.95]),
      [Array.from({ length: 6 }, (_, i): [number, number] => [Math.cos(-i * Math.PI / 3) * 0.72, Math.sin(-i * Math.PI / 3) * 0.72])]),
    poly(Array.from({ length: 6 }, (_, i): [number, number] => [Math.cos(i * Math.PI / 3) * 0.38, Math.sin(i * Math.PI / 3) * 0.38])),
  ],
  // 퍼져 나가는 소리 고리
  rien: () => [disc(0.22), arc(0.55, 0.4, -1, 1), arc(0.55, 0.4, Math.PI - 1, Math.PI + 1), arc(0.95, 0.8, -0.8, 0.8), arc(0.95, 0.8, Math.PI - 0.8, Math.PI + 0.8)],
  // 햇살 후광
  helia: () => [star(12, 1, 0.62, 0.45), disc(0.28)],
  // 거신 조종사의 톱니
  bran: () => [gear(8, 0.95, 0.72, 0.32)],
  // 가슴 반응로: 바깥 고리 + 안쪽 삼각 + 가운데 빛
  lennox: () => [ring(0.95, 0.78), poly([[0, 0.6], [0.52, -0.3], [-0.52, -0.3]], [[[0, 0.3], [-0.26, -0.15], [0.26, -0.15]]]), disc(0.14)],
  // 세운 대검: 칼날 + 십자 가드 + 손잡이 끝 구슬
  velo: () => [poly([[0, 0.98], [0.14, 0.72], [0.12, -0.3], [-0.12, -0.3], [-0.14, 0.72]]), bar(0, -0.38, 0.16, 0.9, Math.PI / 2), bar(0, -0.62, 0.12, 0.36, 0), disc(0.11, 0, -0.86)],
  // 엇갈린 결정 칼날 두 개 + 가운데 위상 핵
  charon: () => [poly([[0, 0.55], [0.5, 0.35], [0.62, -0.1], [0.4, -0.55], [0, -0.7], [-0.4, -0.55], [-0.62, -0.1], [-0.5, 0.35]], [[[0.05, 0.35], [0.05, -0.45], [-0.05, -0.45], [-0.05, 0.35]]]), poly([[-0.55, 0.45], [-0.85, 0.95], [-0.4, 0.6]]), poly([[-0.12, 0.6], [0, 1.0], [0.12, 0.6]]), poly([[0.55, 0.45], [0.85, 0.95], [0.4, 0.6]])],
  ion: () => [poly([[-0.78, -0.9], [-0.56, -0.92], [0.82, 0.86], [0.62, 0.9]]), poly([[0.78, -0.9], [0.56, -0.92], [-0.82, 0.86], [-0.62, 0.9]]), poly([[0, 0.34], [0.3, 0], [0, -0.34], [-0.3, 0]])],
  // 렌치
  grit: () => [bar(-0.1, -0.1, 0.32, 1.5, -Math.PI / 4), arc(0.48, 0.24, -0.25 * Math.PI, 1.25 * Math.PI, 0.45, 0.45)],
  // 관문 고리 안에 어긋나 접힌 두 면 (4.72)
  veil: () => [ring(0.95, 0.8), poly([[-0.5, 0.45], [0.22, 0.45], [0.5, -0.02], [-0.22, -0.02]]), poly([[-0.42, -0.12], [0.3, -0.12], [0.58, -0.55], [-0.14, -0.55]])],
  // 얼음 성소의 눈꽃
  // 궤도를 도는 함선: 기울어진 궤도 고리 + 길쭉한 선체 + 아래로 떨어지는 포탄
  aster: () => [ring(0.98, 0.84, 0, 0.1, 1), poly([[-0.62, 0.2], [0.55, 0.32], [0.8, 0.12], [0.55, -0.02], [-0.62, 0.04], [-0.78, 0.12]]), disc(0.14, 0, -0.42), disc(0.09, -0.3, -0.62), disc(0.09, 0.3, -0.62)],
  // 갑각 손마디 주먹: 네 마디 + 주먹 몸통 + 아래로 퍼지는 맥동 고리 조각 (4.77)
  zarkan: () => [poly([[-0.62, 0.1], [0.62, 0.1], [0.55, -0.42], [-0.55, -0.42]]), ...[-0.45, -0.15, 0.15, 0.45].map((x) => disc(0.15, x, 0.32)), arc(0.98, 0.84, 1.15 * Math.PI, 1.85 * Math.PI)],
  // 비스듬히 내리꽂히는 얼음 창 + 꼬리별
  halvar: () => [bar(-0.12, -0.12, 0.13, 1.4, -Math.PI / 4), poly([[0.42, 0.62], [0.95, 0.95], [0.62, 0.42], [0.5, 0.5]]), bar(-0.45, 0.25, 0.08, 0.6, -Math.PI / 4), bar(0.25, -0.45, 0.08, 0.6, -Math.PI / 4)],
  // 소용돌이: 바깥 고리 + 안으로 감기는 물결 두 줄 + 가운데 물방울
  igna: () => [ring(0.95, 0.8), poly([[0, 0.62], [0.3, 0.05], [0.16, -0.45], [-0.16, -0.45], [-0.3, 0.05]]), bar(0, -0.62, 0.9, 0.12)],
  maren: () => [ring(0.95, 0.8), arc(0.6, 0.47, 0.3, 3.4), arc(0.36, 0.24, 3.4, 6.4), disc(0.14)],
  odra: () => [ring(0.95, 0.8), disc(0.3), ring(0.62, 0.5), bar(0, 0.62, 0.12, 0.5), bar(0.54, -0.31, 0.12, 0.5, 1.05), bar(-0.54, -0.31, 0.12, 0.5, -1.05)],
  kshir: () => [ring(0.95, 0.8), poly([[0, 0.7], [0.22, 0.1], [0, -0.1], [-0.22, 0.1]]), poly([[0.6, -0.35], [0.12, -0.12], [0.1, -0.4]]), poly([[-0.6, -0.35], [-0.12, -0.12], [-0.1, -0.4]])],
  exmachina: () => [ring(0.95, 0.8), ring(0.6, 0.5), poly([[0, 0.75], [0.12, -0.1], [0, -0.75], [-0.12, -0.1]]), poly([[0.7, 0.25], [0.2, 0.05], [0.2, -0.05]]), poly([[-0.7, 0.25], [-0.2, 0.05], [-0.2, -0.05]])],
  // 천칭: 가운데 기둥 + 가로 들보 + 양쪽 접시 둘 + 꼭대기 빛 (5.15 아우레아)
  aurea: () => [ring(0.95, 0.8), bar(0, -0.05, 0.08, 1.0), bar(0, 0.4, 1.2, 0.07), arc(0.22, 0.14, Math.PI, Math.PI * 2), disc(0.1, 0, 0.62), bar(0, -0.55, 0.5, 0.08),
    poly([[-0.75, 0.0], [-0.35, 0.0], [-0.42, -0.12], [-0.68, -0.12]]), poly([[0.35, 0.0], [0.75, 0.0], [0.68, -0.12], [0.42, -0.12]]),
    bar(-0.55, 0.2, 0.04, 0.4), bar(0.55, 0.2, 0.04, 0.4)],
  ursha: () => [ring(0.95, 0.8), disc(0.22), arc(0.62, 0.5, 3.6, 5.8), arc(0.62, 0.5, 0.5, 2.7), bar(0, -0.58, 0.1, 0.4)],
  // 장례 종: 종 몸통 + 종 입 테 + 추 + 양옆으로 퍼지는 울림 두 겹 (5.13 오연)
  oyeon: () => [poly([[-0.14, 0.62], [0.14, 0.62], [0.26, 0.4], [0.32, -0.05], [0.44, -0.3], [-0.44, -0.3], [-0.32, -0.05], [-0.26, 0.4]]), bar(0, -0.36, 1.0, 0.1), disc(0.1, 0, -0.52), arc(0.82, 0.72, -0.7, 0.7), arc(0.82, 0.72, Math.PI - 0.7, Math.PI + 0.7), arc(1.0, 0.92, -0.5, 0.5), arc(1.0, 0.92, Math.PI - 0.5, Math.PI + 0.5)],
  // 세로로 꽂힌 뼈 작살 + 작살촉 + 땅에 퍼지는 울림 두 겹 (5.14 테레스)
  // 펼친 판결문: 위·아래 두루마리 축 + 글줄 셋 + 오른쪽 아래 둥근 인장 (카논)
  canon: () => [ring(0.95, 0.8), bar(0, 0.5, 1.0, 0.12), bar(0, -0.5, 1.0, 0.12), disc(0.08, -0.56, 0.5), disc(0.08, 0.56, 0.5), disc(0.08, -0.56, -0.5), disc(0.08, 0.56, -0.5),
    bar(-0.08, 0.24, 0.7, 0.06), bar(-0.14, 0.06, 0.58, 0.06), bar(-0.2, -0.12, 0.46, 0.06), ring(0.2, 0.12, 0.3, -0.2), disc(0.07, 0.3, -0.2)],
  // 겹친 두 겹 껍질(위 반원 둘)이 가운데서 세로로 갈라지고, 그 아래로 새 몸(둥근 점)이 빠져나온다 (5.38 케흐트)
  kecht: () => [arc(0.95, 0.78, 0.12, Math.PI - 0.12), arc(0.66, 0.52, 0.3, Math.PI - 0.3), bar(0, 0.42, 0.1, 0.9), disc(0.2, 0, -0.38), bar(0, -0.78, 1.5, 0.08)],
  // 키 큰 거울판(테두리 + 비스듬한 반짝임 줄)과 거울에 맞고 되돌아가는 빛 두 줄 (5.37 세실리아)
  cecilia: () => [poly([[-0.42, -0.9], [0.1, -0.9], [0.1, 0.9], [-0.42, 0.9]], [[[-0.32, -0.8], [0.0, -0.8], [0.0, 0.8], [-0.32, 0.8]]]), bar(-0.16, 0.15, 0.08, 0.7, 0.5), bar(-0.16, -0.35, 0.06, 0.4, 0.5),
    bar(0.5, 0.4, 0.7, 0.08, 0.45), bar(0.5, -0.1, 0.7, 0.08, -0.45), disc(0.09, 0.14, 0.15), bar(-0.16, -0.98, 0.9, 0.1)],
  // 닫힌 해치: 모서리 깎인 문틀, 가운데 둥근 손잡이와 살 셋, 양옆 빗장 (5.84 마르타)
  marta: () => [poly([[-0.62, -0.95], [0.62, -0.95], [0.8, -0.75], [0.8, 0.75], [0.62, 0.95], [-0.62, 0.95], [-0.8, 0.75], [-0.8, -0.75]], [[[-0.5, -0.78], [0.5, -0.78], [0.62, -0.62], [0.62, 0.62], [0.5, 0.78], [-0.5, 0.78], [-0.62, 0.62], [-0.62, -0.62]]]), ring(0.36, 0.26), bar(0, 0, 0.62, 0.08), bar(0, 0, 0.62, 0.08, Math.PI / 3), bar(0, 0, 0.62, 0.08, -Math.PI / 3), bar(-0.92, 0.35, 0.2, 0.16), bar(-0.92, -0.35, 0.2, 0.16)],
  // 두 봉우리 설산 앞으로 굴러 내려오는 큰 눈덩이 (5.35 그리다)
  grida: () => [poly([[-0.95, -0.7], [-0.45, 0.55], [-0.12, 0.05], [0.25, 0.7], [0.95, -0.7]]), disc(0.36, 0.42, -0.42), ring(0.36, 0.26, 0.42, -0.42), bar(-0.4, -0.88, 0.7, 0.08)],
  // 땅에서 솟은 싹: 흙 줄 위로 줄기 하나, 양쪽으로 벌어진 잎 둘, 위에 둥근 꽃가루 봉오리 (5.36 루엔)
  ruen: () => [bar(0, -0.72, 1.5, 0.1), bar(0, -0.2, 0.1, 1.0), poly([[-0.05, -0.05], [-0.4, 0.05], [-0.75, 0.35], [-0.45, 0.42], [-0.12, 0.2]]), poly([[0.05, -0.25], [0.4, -0.15], [0.75, 0.15], [0.45, 0.22], [0.12, 0.0]]), disc(0.22, 0, 0.5), ring(0.36, 0.3, 0, 0.5)],
  // 반쯤 겹쳐 어긋난 두 고리(빛과 그늘)와 그 사이를 가르는 세로 솔기 (5.34 야누)
  janu: () => [ring(0.62, 0.5, -0.22, 0.06), ring(0.62, 0.5, 0.22, -0.06), bar(0, 0, 0.08, 1.7), disc(0.1, -0.22, 0.06), disc(0.1, 0.22, -0.06)],
  // 모루 위에 놓인 작은 태양(빛살 여덟)과 비스듬히 걸친 망치 (5.33 포르낙스)
  fornax: () => [poly([[-0.85, -0.5], [0.85, -0.5], [0.64, -0.66], [0.3, -0.68], [0.36, -0.96], [-0.36, -0.96], [-0.3, -0.68], [-0.64, -0.66]]),
    star(8, 0.44, 0.26, 0.17), disc(0.11), bar(0.56, 0.5, 0.1, 0.7, -0.75), bar(0.76, 0.76, 0.4, 0.18, -0.75)],
  // 지휘봉과 이어진 두 음표, 아래에 한 마디 네 박 (첫 박 강박은 크게) (5.32 토니카)
  tonica: () => [ring(0.95, 0.82), bar(-0.12, 0.18, 1.25, 0.06, 0.7), disc(0.09, -0.56, -0.2),
    disc(0.11, 0.12, -0.32), disc(0.11, 0.48, -0.22), bar(0.22, -0.06, 0.05, 0.52), bar(0.58, 0.04, 0.05, 0.52), bar(0.4, 0.27, 0.42, 0.08, 0.28),
    disc(0.09, -0.45, -0.62), disc(0.055, -0.17, -0.66), disc(0.055, 0.11, -0.66), disc(0.055, 0.39, -0.62)],
  // 기관차 동륜: 바퀴 테 + 바큇살 여덟 + 허브 + 균형추 반달 + 아래 레일 (5.24 로코)
  loco: () => [
    ring(0.86, 0.72, 0, 0.12), disc(0.16, 0, 0.12), arc(0.62, 0.4, 0.25 * Math.PI, 0.75 * Math.PI, 0, 0.12),
    ...Array.from({ length: 8 }, (_, i) => bar(Math.cos((i * Math.PI) / 4) * 0.42, 0.12 + Math.sin((i * Math.PI) / 4) * 0.42, 0.5, 0.06, (i * Math.PI) / 4)),
    bar(0, -0.88, 1.8, 0.1),
  ],
  // 거미줄: 육각 실 고리 둘 + 바큇살 여섯 + 가운데 작은 거미 몸 (5.23 실라)
  silla: () => {
    const hex = (r: number): Array<[number, number]> => Array.from({ length: 6 }, (_, i) => [Math.cos(Math.PI / 6 + (i * Math.PI) / 3) * r, Math.sin(Math.PI / 6 + (i * Math.PI) / 3) * r] as [number, number]);
    const hexRing = (r1: number, r0: number) => poly(hex(r1), [hex(r0).reverse()]);
    return [
      hexRing(0.95, 0.87), hexRing(0.6, 0.53),
      ...Array.from({ length: 6 }, (_, i) => bar(Math.cos(Math.PI / 6 + (i * Math.PI) / 3) * 0.52, Math.sin(Math.PI / 6 + (i * Math.PI) / 3) * 0.52, 0.84, 0.07, Math.PI / 6 + (i * Math.PI) / 3)),
      disc(0.17, 0, -0.04), disc(0.11, 0, 0.2),
    ];
  },
  // 소대장 계급 갈매기 둘 위로 돋아난 호박 결정 셋 (5.21 에반)
  evan: () => [
    chevron(-0.35, 0.8, 0.22, 0.42), chevron(-0.78, 0.8, 0.22, 0.42),
    poly([[0, 0.98], [0.14, 0.6], [0, 0.2], [-0.14, 0.6]]),
    poly([[0.42, 0.72], [0.5, 0.42], [0.3, 0.14], [0.26, 0.46]]),
    poly([[-0.42, 0.72], [-0.26, 0.46], [-0.3, 0.14], [-0.5, 0.42]]),
  ],
  // 신경 중계 육각 고리 + 가운데로 모여드는 각진 날개 드론 셋 (5.22 볼코바)
  volkova: () => [
    poly([[0.364, 0.21], [0.0, 0.42], [-0.364, 0.21], [-0.364, -0.21], [-0.0, -0.42], [0.364, -0.21]], [[[0.208, -0.12], [-0.0, -0.24], [-0.208, -0.12], [-0.208, 0.12], [0.0, 0.24], [0.208, 0.12]]]),
    disc(0.1),
    poly([[0.0, 0.56], [0.2, 0.86], [0.0, 0.76], [-0.2, 0.86]]),
    poly([[-0.485, -0.28], [-0.845, -0.257], [-0.658, -0.38], [-0.645, -0.603]]),
    poly([[0.485, -0.28], [0.645, -0.603], [0.658, -0.38], [0.845, -0.257]]),
  ],
  // 틈 미로: 기울인 네모 테 안에 꺾인 미로 길 + 가운데 틈 (5.16 미로)
  miro: () => [
    poly([[0, 0.98], [0.98, 0], [0, -0.98], [-0.98, 0]], [[[0, 0.8], [0.8, 0], [0, -0.8], [-0.8, 0]]]),
    bar(-0.18, 0.3, 0.7, 0.11, Math.PI / 4), bar(0.3, 0.18, 0.11, 0.7, Math.PI / 4), bar(0.18, -0.3, 0.7, 0.11, Math.PI / 4), bar(-0.3, -0.18, 0.11, 0.5, Math.PI / 4),
    poly([[0, 0.14], [0.14, 0], [0, -0.14], [-0.14, 0]]),
  ],
  teres: () => [bar(0, 0.05, 0.12, 1.3), poly([[0, 0.95], [0.22, 0.55], [0, 0.65], [-0.22, 0.55]]), arc(0.62, 0.5, 1.15 * Math.PI, 1.85 * Math.PI), arc(0.95, 0.83, 1.2 * Math.PI, 1.8 * Math.PI)],
  linnea: () => [0, 1, 2].map((i) => bar(0, 0, 0.22, 1.9, (i * Math.PI) / 3)).concat([disc(0.3)]),
  // 독침 말벌
  vespa: () => [poly([[0, 0.95], [0.35, 0.2], [0, -0.95], [-0.35, 0.2]]), bar(-0.5, 0.1, 0.7, 0.2, 0.5), bar(0.5, 0.1, 0.7, 0.2, -0.5)],
  // 얼굴의 세 줄 전투 문양
  skadi: () => [bar(-0.45, 0, 0.22, 1.6, 0.45), bar(0, 0, 0.22, 1.6, 0.45), bar(0.45, 0, 0.22, 1.6, 0.45)],
  // 가슴의 겹 갈매기 표시등
  borea: () => [chevron(-0.55, 0.9, 0.32, 0.6), chevron(0.15, 0.9, 0.32, 0.6)],
};

const geoCache = new Map<string, THREE.BufferGeometry>();
function emblemGeo(id: string): THREE.BufferGeometry | null {
  const draw = EMBLEMS[id];
  if (!draw) return null;
  let g = geoCache.get(id);
  if (!g) {
    g = new THREE.ExtrudeGeometry(draw(), { depth: 0.12, bevelEnabled: false, curveSegments: 10 });
    // 도형의 위(+y)를 모델 앞(-z)으로, 두께는 위로(+y) — 눕히기
    g.rotateX(-Math.PI / 2);
    geoCache.set(id, g);
  }
  return g;
}

const ray = new THREE.Raycaster();
const DOWN = new THREE.Vector3(0, -1, 0);

/**
 * 모델 윗면 가운데에 문장을 붙인다. 가운데가 포탑이면 포탑에 달아 같이 돈다.
 * backing: 어두운 받침판 (생체는 끔). 반환: 붙였으면 true
 */
export function addEmblem(root: THREE.Object3D, turret: THREE.Object3D | undefined, id: string, accent: number, backing = true): boolean {
  const geo = emblemGeo(id);
  if (!geo) return false;
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  if (box.isEmpty()) return false;
  const size = box.getSize(new THREE.Vector3());
  const c = box.getCenter(new THREE.Vector3());
  const s = Math.max(0.15, Math.min(size.x, size.z) * 0.21);
  // 위에서 아래로 쏴서 윗면 높이 찾기 (투명·발광 부품은 건너뜀)
  ray.set(new THREE.Vector3(c.x, box.max.y + 1, c.z), DOWN);
  let hit: THREE.Intersection | undefined;
  try {
    hit = ray.intersectObject(root, true).find((h) => {
      const m = (h.object as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      return !!m && !Array.isArray(m) && !m.transparent && !(m.emissiveIntensity > 1);
    });
  } catch { hit = undefined; }
  const top = hit ? hit.point.y : box.max.y;
  let host: THREE.Object3D = root;
  if (turret && hit) { let o: THREE.Object3D | null = hit.object; while (o && o !== root) { if (o === turret) { host = turret; break; } o = o.parent; } }

  const g = new THREE.Group();
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.18, 0.1, 20), plateMat());
  plate.position.y = 0.05;
  const mark = new THREE.Mesh(geo, markMat(accent));
  mark.position.y = 0.1;
  // 생체(껍질·살)는 금속 받침이 뚜껑처럼 보여 문양만 붙인다
  if (backing) g.add(plate);
  g.add(mark);
  g.scale.setScalar(s);
  const p = new THREE.Vector3(c.x, top + s * 0.02, c.z);
  host.worldToLocal(p);
  g.position.copy(p);
  host.add(g);
  return true;
}

let plate: THREE.MeshStandardMaterial | null = null;
function plateMat(): THREE.MeshStandardMaterial {
  if (!plate) {
    plate = new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.5, metalness: 0.4 });
    plate.userData.kit = true; plate.userData.noPanels = true; plate.userData.emblem = true;
  }
  return plate;
}
const marks = new Map<number, THREE.MeshStandardMaterial>();
function markMat(accent: number): THREE.MeshStandardMaterial {
  let m = marks.get(accent);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 1.2, roughness: 0.4 });
    m.userData.kit = true; m.userData.emblem = true; m.userData.noPanels = true;
    marks.set(accent, m);
  }
  return m;
}
