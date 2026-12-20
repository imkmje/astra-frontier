/**
 * 5.26 녹스 궁극기 「개기 일식」 입체 연출 (그림만: 일식 규칙은 엔진 mechanics.ts 의 ultEclipse 그대로 읽는다)
 *
 *  · 가려짐  : 화면 위쪽 하늘에 금빛 해가 떠오르고, 검은 달이 미끄러져 들어와 해를 덮는다.
 *  · 개기    : 다 덮이는 순간 가장자리에 '다이아몬드 반지' 섬광이 번쩍이고, 검은 원 둘레로 금빛 코로나가 터져 나온다.
 *              땅에는 그림자 앞머리(금빛 테)가 화면 가운데서 바깥으로 휩쓸고 지나가며, 화면 가장자리부터 어둠이 내려앉는다.
 *  · 이어짐  : 검은 해는 작아져 하늘 위쪽에 머물며 코로나가 천천히 돌고 일렁인다. 공중에는 금빛 재가 천천히 떠내려온다.
 *  · 끝남    : 달이 반대쪽으로 빠져나가며 다시 반지 섬광, 빛 고리가 퍼지고 어둠이 걷힌다.
 *
 * 하늘 그림은 카메라 앞에 붙어 있어(지도 전체 효과라 자리가 없다) 어디를 보든 같은 자리에 보인다.
 * 엔진에서 읽는 것: mstate(s, who).ultEclipse 의 until · dur (플레이어·AI 아군).
 */
import * as THREE from 'three';
import type { BattleState } from '../../engine/types';
import { mechanicOwners, mstate } from '../../engine/mechanics';
import { S, clamp01, easeOut } from '../skillVfx';
import type { UltVfx, VfxCtx } from './types';
import { Clock, Sparks, canvasTex, groundDist, screenGround, screenPoint, softDot } from './sparks';

const GOLD = new THREE.Color(0xffb04a);
const AMBER = new THREE.Color(0xff7a2a);
const WHITE = new THREE.Color(0xfff4dc);
/** 보통 섞기 색 (밝은 바닥에서도 금빛이 남는다) */
const P_GOLD = new THREE.Color(1.9, 0.95, 0.2);
const P_AMBER = new THREE.Color(1.9, 0.55, 0.12);

/** 다 가려지는 때(초) · 작아져 자리 잡는 때 */
const TOTAL_AT = 1.5;
const SETTLE_AT = 3.2;
const SETTLE_T = 1.1;
/** 끝나기 몇 초 전부터 달이 빠지는가 */
const EXIT_T = 1.4;

function coronaTex(): THREE.Texture | null {
  return canvasTex(512, 512, (g) => {
    const c = 256;
    // 바탕 빛 (안쪽 밝고 밖으로 사라짐)
    const gr = g.createRadialGradient(c, c, c * 0.3, c, c, c);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.42, 'rgba(255,230,190,0.85)'); gr.addColorStop(0.55, 'rgba(255,190,110,0.35)'); gr.addColorStop(0.8, 'rgba(255,150,60,0.08)'); gr.addColorStop(1, 'rgba(255,140,40,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
    // 코로나 줄기
    let seed = 11;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    g.lineCap = 'round';
    for (let i = 0; i < 90; i++) {
      const a = rnd() * Math.PI * 2, len = 0.48 + rnd() * rnd() * 0.5, w = 1 + rnd() * 4;
      const sg = g.createLinearGradient(c + Math.cos(a) * c * 0.33, c + Math.sin(a) * c * 0.33, c + Math.cos(a) * c * len, c + Math.sin(a) * c * len);
      sg.addColorStop(0, 'rgba(255,245,220,0.9)'); sg.addColorStop(1, 'rgba(255,170,80,0)');
      g.strokeStyle = sg; g.lineWidth = w;
      const bend = (rnd() - 0.5) * 0.25;
      g.beginPath(); g.moveTo(c + Math.cos(a) * c * 0.33, c + Math.sin(a) * c * 0.33);
      g.quadraticCurveTo(c + Math.cos(a + bend) * c * len * 0.7, c + Math.sin(a + bend) * c * len * 0.7, c + Math.cos(a + bend * 2) * c * len, c + Math.sin(a + bend * 2) * c * len);
      g.stroke();
    }
  });
}

/** 해 (빛나는 원반) */
function sunTex(): THREE.Texture | null {
  return canvasTex(256, 256, (g) => {
    const c = 128;
    const gr = g.createRadialGradient(c, c, 0, c, c, c);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.34, 'rgba(255,250,230,1)'); gr.addColorStop(0.4, 'rgba(255,220,150,0.9)'); gr.addColorStop(0.55, 'rgba(255,170,80,0.35)'); gr.addColorStop(1, 'rgba(255,140,40,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  });
}

/** 달 (검은 원, 가장자리만 살짝 부드럽게) */
function moonTex(): THREE.Texture | null {
  return canvasTex(256, 256, (g) => {
    const c = 128;
    const gr = g.createRadialGradient(c, c, 0, c, c, c);
    gr.addColorStop(0, 'rgba(6,4,10,1)'); gr.addColorStop(0.92, 'rgba(14,8,20,1)'); gr.addColorStop(0.985, 'rgba(14,8,20,0.9)'); gr.addColorStop(1, 'rgba(14,8,20,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  });
}

/** 다이아몬드 반지 섬광 (네 갈래 별빛) */
function starTex(): THREE.Texture | null {
  return canvasTex(256, 256, (g) => {
    const c = 128;
    const gr = g.createRadialGradient(c, c, 0, c, c, c * 0.5);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.2, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    for (const [w, h, a] of [[c, 5, 1], [5, c, 1], [c * 0.6, 3, 0.6]] as Array<[number, number, number]>) {
      for (const rot of a === 0.6 ? [Math.PI / 4, -Math.PI / 4] : [0]) {
        g.save(); g.translate(c, c); g.rotate(rot);
        const lg = g.createLinearGradient(-w, 0, w, 0);
        lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.5, `rgba(255,255,255,${a})`); lg.addColorStop(1, 'rgba(255,255,255,0)');
        if (h > w) { const vg = g.createLinearGradient(0, -h, 0, h); vg.addColorStop(0, 'rgba(255,255,255,0)'); vg.addColorStop(0.5, `rgba(255,255,255,${a})`); vg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = vg; }
        else g.fillStyle = lg;
        g.fillRect(-w, -h / 2, w * 2, h);
        g.restore();
      }
    }
  });
}

/** 화면 가장자리로 갈수록 짙은 어둠 */
function vignetteTex(): THREE.Texture | null {
  return canvasTex(256, 256, (g) => {
    const c = 128;
    const gr = g.createRadialGradient(c, c * 0.95, c * 0.15, c, c, c * 1.15);
    gr.addColorStop(0, 'rgba(10,6,20,0.18)'); gr.addColorStop(0.55, 'rgba(10,6,20,0.42)'); gr.addColorStop(1, 'rgba(6,3,12,0.85)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  });
}

/** 땅을 휩쓰는 그림자 앞머리 고리 */
function frontTex(): THREE.Texture | null {
  return canvasTex(512, 512, (g) => {
    const c = 256;
    const gr = g.createRadialGradient(c, c, c * 0.7, c, c, c);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.8, 'rgba(255,255,255,0.15)'); gr.addColorStop(0.95, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  });
}

const _p = new THREE.Vector3(), _g = new THREE.Vector3();
const mk = (map: THREE.Texture | null, color: THREE.Color, additive: boolean, order: number): THREE.Mesh => {
  const m = new THREE.Mesh(S().plane, new THREE.MeshBasicMaterial({ map, color, transparent: true, opacity: 0, depthWrite: false, depthTest: false, toneMapped: false, fog: false, side: THREE.DoubleSide, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
  m.renderOrder = order; m.frustumCulled = false;
  return m;
};
const op = (m: THREE.Mesh, v: number) => { (m.material as THREE.MeshBasicMaterial).opacity = v; };

export function makeNoxUlt(): UltVfx {
  const group = new THREE.Group();
  const tx = { corona: coronaTex(), sun: sunTex(), moon: moonTex(), star: starTex(), vig: vignetteTex(), front: frontTex(), dot: softDot() };
  // 하늘 (카메라를 보는 판들)
  const sky = new THREE.Group();
  const vig = mk(tx.vig, new THREE.Color(1, 1, 1), false, 900);
  // 해 뒤의 어둔 하늘 (밝은 바닥 위에서도 코로나가 보이게)
  const shade = mk(tx.dot, new THREE.Color(0.02, 0.01, 0.04), false, 901);
  const halo = mk(tx.dot, AMBER.clone().multiplyScalar(0.8), true, 901);
  const sun = mk(tx.sun, WHITE.clone().multiplyScalar(1.3), true, 902);
  const corona = mk(tx.corona, GOLD.clone().multiplyScalar(1.15), true, 903);
  const corona2 = mk(tx.corona, WHITE.clone().multiplyScalar(0.5), true, 903);
  const moon = mk(tx.moon, new THREE.Color(1, 1, 1), false, 904);
  const rim = new THREE.Mesh(new THREE.RingGeometry(0.985, 1.03, 96), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 3.2, 2.2), transparent: true, opacity: 0, depthWrite: false, depthTest: false, toneMapped: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  rim.renderOrder = 905; rim.frustumCulled = false;
  const star = mk(tx.star, WHITE.clone().multiplyScalar(2.2), true, 906);
  sky.add(shade, halo, sun, corona, corona2, moon, rim, star);
  // 땅
  const front = new THREE.Mesh(S().plane, new THREE.MeshBasicMaterial({ map: tx.front, color: P_GOLD.clone(), transparent: true, opacity: 0, depthWrite: false, depthTest: false, toneMapped: false, fog: false, side: THREE.DoubleSide }));
  front.rotation.x = -Math.PI / 2; front.renderOrder = 5; front.frustumCulled = false;
  group.add(vig, sky, front);
  group.visible = false;
  const sparks = new Sparks(260, tx.dot, false);
  group.add(sparks.mesh);
  const clock = new Clock();
  let lastStart = -1;
  let frontAt = -1, frontX = 0, frontZ = 0, frontY = 0, frontBig = 0;
  let wasTotal = false, wasExit = false;

  const vfx: UltVfx = {
    group, kick: 0,
    update(s: BattleState, ctx: VfxCtx) {
      let e: { until: number; dur: number } | null = null;
      for (const who of mechanicOwners(s)) {
        const u = mstate(s, who).ultEclipse;
        if (u && u.until > s.time && (!e || u.until > e.until)) e = u;
      }
      const t = s.time;
      lastT = t;
      if (!e && frontAt < 0 && !sparks.live && !group.visible) { clock.reset(); return; }
      const dt = clock.step(t);
      const cam = ctx.camera;
      if (!e) {
        group.visible = sparks.live > 0 || frontAt >= 0;
        sky.visible = false; op(vig, 0);
        drawFront(t);
        sparks.tick(dt, cam);
        return;
      }
      group.visible = true; sky.visible = true;
      const start = e.until - e.dur;
      if (Math.abs(start - lastStart) > 0.01) { lastStart = start; wasTotal = false; wasExit = false; }
      const age = t - start, remain = e.until - t;
      const gd = groundDist(cam, 0);
      const aspect = (cam as THREE.PerspectiveCamera).aspect ?? 1.4;
      // 어둠: 화면 앞을 덮는 판
      const vd = gd * 0.6;
      const vh = screenPoint(cam, 0, 0, vd, _p);
      vig.position.copy(_p); vig.quaternion.copy(cam.quaternion);
      vig.scale.set(vh * aspect * 1.15, vh * 1.15, 1);
      const dark = clamp01((age - TOTAL_AT + 0.6) / 1.2) * clamp01(remain / EXIT_T);
      op(vig, dark * 0.95);
      // 하늘의 해: 처음엔 크게 화면 위쪽, 자리 잡으면 작게 더 위로
      const st = easeOut(clamp01((age - SETTLE_AT) / SETTLE_T));
      const ny = 0.36 + (0.5 - 0.36) * st, nx = 0.0 + 0.5 * st;
      const sd = gd * 0.45;
      const sh = screenPoint(cam, nx, ny, sd, _p);
      const R = sh * (0.15 - 0.075 * st);                 // 해 반지름 (m)
      sky.position.copy(_p); sky.quaternion.copy(cam.quaternion);
      // 달의 자리: 들어옴(오른쪽 위에서) → 가운데 → 나감(왼쪽 아래로)
      const inK = easeOut(clamp01(age / TOTAL_AT));
      const outK = clamp01(1 - remain / EXIT_T);
      const mo = (1 - inK) * 2.1 - outK * outK * 2.1;
      moon.position.set(mo * R * 0.9, mo * R * 0.35, 0.02);
      moon.scale.setScalar(R * 2.04);
      op(moon, clamp01(age / 0.25) * clamp01(remain / 0.3));
      const appear = clamp01(age / 0.4) * clamp01(remain / 0.5);
      // 해 원반: 달이 덮을수록 눈에 띄는 밝음이 준다 (덧칠이라 달 뒤에서는 달이 가린다)
      const cover = 1 - Math.min(1, Math.abs(mo) / 2);
      sun.scale.setScalar(R * 5.4); op(sun, appear * (1 - 0.85 * clamp01((age - TOTAL_AT) / 0.4) * (1 - clamp01(outK * 2))));
      halo.scale.setScalar(R * (7 - 3 * cover)); op(halo, appear * (0.7 - 0.5 * cover));
      shade.scale.setScalar(R * 7); op(shade, appear * (0.35 + 0.5 * clamp01((age - TOTAL_AT + 0.6) / 1.0)));
      // 코로나: 다 가려지면 터져 나온다
      const total = cover > 0.97 ? 1 : 0;
      const cor = clamp01((age - TOTAL_AT + 0.1) / 0.5) * clamp01((remain - EXIT_T * 0.4) / 0.6);
      const puff = 1 + 0.35 * clamp01(1 - (age - TOTAL_AT) / 0.8) * (age > TOTAL_AT ? 1 : 0);
      corona.scale.setScalar(R * 4.4 * puff * (1 + 0.04 * Math.sin(ctx.realTime * 2.2)));
      corona.rotation.z = ctx.realTime * 0.05;
      op(corona, cor);
      corona2.scale.setScalar(R * 3.4 * puff * (1 + 0.05 * Math.sin(ctx.realTime * 3.1 + 1)));
      corona2.rotation.z = -ctx.realTime * 0.08 + 1;
      op(corona2, cor * 0.7);
      rim.position.copy(moon.position); rim.position.z = 0.03;
      rim.scale.setScalar(R * 1.02);
      op(rim, cor * (0.85 + 0.15 * Math.sin(ctx.realTime * 4)));
      // 다이아몬드 반지 (다 가려지는 순간 · 빠져나가는 순간)
      const f1 = age - TOTAL_AT, f2 = EXIT_T * 0.55 - remain;
      const flashK = Math.max(f1 > -0.15 && f1 < 0.9 ? Math.max(0, 1 - Math.abs(f1 + 0.05) / (f1 < 0 ? 0.15 : 0.9)) : 0, f2 > -0.15 && f2 < 0.9 ? Math.max(0, 1 - Math.abs(f2) / (f2 < 0 ? 0.15 : 0.9)) : 0);
      const sa = f2 > -0.15 ? -2.4 : 0.75;
      star.position.set(Math.cos(sa) * R, Math.sin(sa) * R, 0.04);
      star.scale.setScalar(R * (1.2 + 2.8 * flashK));
      star.rotation.z = ctx.realTime * 0.3;
      op(star, flashK * 0.9);
      // 개기의 순간: 화면 흔들림 · 땅을 휩쓰는 그림자 테
      if (!wasTotal && total && age < SETTLE_AT) {
        wasTotal = true; vfx.kick += 0.45;
        startFront(cam, ctx, gd);
      }
      if (!wasExit && remain < EXIT_T * 0.55) { wasExit = true; vfx.kick += 0.2; startFront(cam, ctx, gd); }
      drawFront(t);
      // 금빛 재: 화면 안에서 천천히 떠내려온다
      if (age > TOTAL_AT && remain > 0.5) {
        const rate = (ctx.heavy ? 26 : 12) * dt;
        let n = Math.floor(rate) + (Math.random() < rate % 1 ? 1 : 0);
        while (n-- > 0) {
          screenGround(cam, (Math.random() - 0.5) * 2.2, (Math.random() - 0.5) * 2.2, 0, _g);
          const y = ctx.ground(_g.x, _g.z) + 4 + Math.random() * 12;
          const c = Math.random() < 0.7 ? P_GOLD : P_AMBER;
          sparks.emit(_g.x, y, _g.z, (Math.random() - 0.5) * 1.2, -0.8 - Math.random() * 1.2, (Math.random() - 0.5) * 1.2, 2.5 + Math.random() * 2, 0.3 + Math.random() * 0.35, c, 1);
        }
      }
      sparks.tick(dt, cam);
    },
    dispose() {
      for (const k of Object.values(tx)) k?.dispose();
      sparks.dispose();
      rim.geometry.dispose();
      group.traverse((o) => { const m = o as THREE.Mesh; if (m.material) (m.material as THREE.Material).dispose(); });
    },
  };

  function startFront(cam: THREE.Camera, ctx: VfxCtx, gd: number): void {
    screenGround(cam, 0, 0, 0, _g);
    frontX = _g.x; frontZ = _g.z; frontY = ctx.ground(_g.x, _g.z);
    frontAt = lastT; frontBig = gd * 1.6;
  }
  let lastT = 0;
  function drawFront(t: number): void {
    lastT = t;
    if (frontAt < 0) { op(front, 0); return; }
    const a = (t - frontAt) / 1.6;
    if (a >= 1 || a < 0) { frontAt = -1; op(front, 0); return; }
    front.position.set(frontX, frontY + 0.15, frontZ);
    const r = 2 + frontBig * easeOut(a);
    front.scale.set(r * 2, r * 2, 1);
    op(front, (1 - a) * 0.9);
  }

  return vfx;
}
