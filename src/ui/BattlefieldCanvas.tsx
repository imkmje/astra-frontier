/**
 * 전장 캔버스 + 터치 입력.
 *  한 손가락 탭   : 아군 = 선택 / 적 = 집중 공격 / 빈 땅 = 이동 (5.8.1: [공격 이동]을 켠 뒤면 공격 이동. 5.11: 설정에서 기본을 공격 이동으로 바꾸면 반대)
 *  한 손가락 끌기 : 범위 선택
 *  두 손가락      : 화면 이동 + 확대·축소
 *  조준 모드      : 누르는 동안 범위 미리보기, 손을 떼면 발동
 *  지점 고르기    : (집결지 지정 등) 탭한 월드 좌표를 onPick 으로 넘긴다
 * 호버는 쓰지 않는다. 마우스도 같은 Pointer Events 로 동작(PC 테스트용, 휠 = 확대·축소).
 */
import { aimSide } from '../engine/aimHits';
import { loadTapAttack, tapIsAttack } from './movePrefs';
import { useEffect, useRef, useState } from 'react';
import { BattleLoading } from './BattleLoading';
import { commanderById, skillById, unitById } from '../data/registry';
import { renderOpts } from '../engine/renderer';
import { canUse3D, loadFpsMeter, loadGfx } from '../store/gfx';
import { dist2 } from '../engine/combat';
import { scaleTargeting } from '../engine/areaScale';
import type { GameLoop } from '../engine/loop';
import { markWall, wallAt } from '../engine/fieldWorks';
import { castSkill, commandAttack, commandMove, heroBoundSlot } from '../engine/simulation';
import { heroCastCheck, heroDefOf, heroUnit } from '../engine/hero';
import { ULT_SLOT, castUlt, ultDefOf, ultRadius } from '../engine/ultimate';
import { lineToEdge, rayInside } from '../engine/ultRun';
import { mechanicOf } from '../engine/mechanics';
import { clampTrack, layTrack, RAIL_MIN, railStartValid } from '../engine/railway';
import { mimicDir, mimicFrom, mimicShape } from '../engine/mimic';
import { callPhalanx, drDocOf, phalanxPlan, slotsOf } from '../engine/phalanx';
import { callWind, tmDocOf, WIND_BACK, windFrom } from '../engine/storm';
import { launchFrom, useAvalanche } from '../engine/avalanche';
import { bulkAim } from '../engine/bulkhead';
import { MECHANIC_SLOT, mechanicAimRadius, mechanicAimSide, mechanicAimTally, mechanicAimTargets, mechanicPlaceZones, mechanicTargetValid, useMechanicAt } from '../engine/mechanics';
import { defenseAt, placeDefense, placementProblem } from '../engine/defenses';
import { bellOwner, ringBell } from '../engine/bell';
import type { Camera, Vec2 } from '../engine/types';
import { gdReach } from '../engine/gridaDoc';

const TAP_SLOP = 12;          // 이만큼(px) 움직이면 탭이 아니라 끌기
const TOUCH_PAD = 16;         // 손가락 오차 보정: 유닛 판정 반경에 더하는 화면 px

interface Props {
  loop: GameLoop;
  /** 이 기기에서 3D 화면이 계속 느릴 때 한 번 (안내는 위쪽 안내 줄에 띄운다) */
  onSlow?: () => void;
  aimingSlot: number | null;
  onAimDone: (result: 'cast' | 'fail' | 'cancel', /** 못 쓴 까닭 (엔진이 알려 줄 때) */ why?: string) => void;
  onSelectionChange: () => void;
  /** 켜져 있으면 다음 탭 위치를 넘긴다 (선택·명령 대신) */
  picking?: boolean;
  onPick?: (world: Vec2) => void;
  /** 5.8.1 [공격 이동] 버튼을 누른 상태: 다음 빈 땅 탭은 가는 길의 적과 싸우며 이동 */
  attackMoving?: boolean;
  onAttackMoveDone?: () => void;
  /** 이동 명령에서 공성 유닛만 남아 아무도 움직이지 않았을 때 */
  onSiegeHeld?: () => void;
}

interface Ptr { id: number; start: Vec2; cur: Vec2; startedAt: number }

export function BattlefieldCanvas({ loop, onSlow, aimingSlot, onAimDone, onSelectionChange, picking = false, onPick, onSiegeHeld, attackMoving = false, onAttackMoveDone }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const aimRef = useRef(aimingSlot);
  aimRef.current = aimingSlot;
  const cbRef = useRef({ onAimDone, onSelectionChange, onPick, picking, onSiegeHeld, attackMoving, onAttackMoveDone });
  cbRef.current = { onAimDone, onSelectionChange, onPick, picking, onSiegeHeld, attackMoving, onAttackMoveDone };

  // 초당 장면 수 표시 (설정에서 켠 경우)
  const [meter, setMeter] = useState('');
  useEffect(() => {
    if (!loadFpsMeter()) return;
    const id = setInterval(() => {
      const v = loop.view3d as unknown as { status?: { scale: number; shaderErrors: number }; perf?: { gl: number } } | null;
      setMeter([`초당 ${Math.round(loop.fps)}장 (화면 신호 ${Math.round(loop.rafRate)}회)`,
        v?.status ? `선명도 ${Math.round(v.status.scale * 100)}%${v.status.shaderErrors ? ` · 그리기 실패 ${v.status.shaderErrors}` : ''}` : '',
        `계산 ${loop.workMs.toFixed(1)}ms${v?.perf ? ` (그리기 준비 ${v.perf.gl.toFixed(1)})` : ''}`].filter(Boolean).join('\n'));
    }, 500);
    return () => clearInterval(id);
  }, [loop]);

  const slowRef = useRef(onSlow); slowRef.current = onSlow;
  // 3D 가 이 기기에서 계속 버거우면(해상도를 낮춰 봐도 초당 20장 미만이 18초) 한 번만 그래픽 '절전'을 권한다
  useEffect(() => {
    let slow = 0;
    const id = setInterval(() => {
      const v = loop.view3d as unknown as { status?: { scale: number; fps: number } } | null;
      if (!v?.status || loop.speed === 0 || document.hidden) return;
      slow = v.status.fps < 20 ? slow + 1 : 0;
      if (slow >= 18) { // 해상도를 낮춰 보는 데 8초쯤 걸리므로 그 뒤까지 본다
        clearInterval(id);
        try { if (sessionStorage.getItem('astra-frontier.slowHint')) return; sessionStorage.setItem('astra-frontier.slowHint', '1'); } catch { /* 무시 */ }
        slowRef.current?.();
      }
    }, 1000);
    return () => clearInterval(id);
  }, [loop]);

  // 3D 준비 단계: loading → ready, 못 띄우면 nogl(기기 미지원) · fail(준비 실패) · lost(도중 오류)
  const [stage, setStage] = useState<'loading' | 'ready' | 'nogl' | 'fail' | 'lost'>('loading');

  // 조준 모드 해제 시 미리보기 제거
  // 5.24 선로 깔기: 조준을 그만두면 골라 둔 시작점도 잊는다
  useEffect(() => { if (aimingSlot === null) { loop.overlay.aim = null; loop.state.mechanic.railFrom = undefined; } }, [aimingSlot, loop]);

  useEffect(() => {
    const canvas = ref.current!;
    // 그래픽 품질: 3D 화질과 화면 해상도 상한
    const gfx = loadGfx();
    renderOpts.shadows = gfx !== 'saver';
    loop.maxDpr = gfx === 'saver' ? 1.5 : 2;
    let alive = true;
    // 3D 전장: 준비되는 동안은 '불러오는 중', 그 뒤 2D 캔버스는 3D 위의 덧그림 층이 된다 (3.44 부터 2D 전장은 없다)
    let glCanvas: HTMLCanvasElement | null = null;
    const fail = (why: 'nogl' | 'fail' | 'lost') => { loop.hold = false; if (alive) setStage(why); };
    if (!canUse3D()) fail('nogl');
    else {
      loop.hold = true;
      void import('../render3d/battle3d').then(async ({ Battle3D }) => {
        const b = await Battle3D.create(loop.ctx.mission, gfx === 'high' ? 'high' : gfx === 'saver' ? 'low' : 'normal', true, true, commanderById.get(loop.state.loadout.mainCommanderId)?.origin);
        if (!alive) { b.dispose(); return; }
        b.leanDecal(); b.watchLock = true; // 6.0.8 바닥 고리를 매끈하고 가볍게 · 저전력 모드에서 화면이 흐려졌다 돌아오지 않게
        glCanvas = b.canvas;
        Object.assign(glCanvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', pointerEvents: 'none' });
        canvas.parentElement?.insertBefore(glCanvas, canvas);
        loop.setView3D(b);
        // 5.3.1 불러오기 화면이 덮은 채로 병력·그림자·재질을 미리 그려 둔다 (전투 첫 몇 초의 멈칫 없애기)
        const pw0 = performance.now();
        loop.renderPaused = true;
        try { await b.prewarm(loop.state, loop.camera, loop.viewport, loop.overlay, loop.ctx.theme); } catch (e) { console.warn('[3d] 예열 실패', e); } finally { loop.renderPaused = false; }
        if (!alive) return;
        if (new URLSearchParams(location.search).has('debug')) console.info('[3d] 예열', Math.round(performance.now() - pw0), 'ms');
        if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { __b3: b }); // 성능 측정용
        loop.hold = false;
        setStage('ready');
        loop.onView3DLost = () => { glCanvas?.remove(); glCanvas = null; fail('lost'); };
      }).catch((e) => { console.error('[3d] 준비 실패', e); fail('fail'); });
    }
    loop.attach(canvas);

    const ro = new ResizeObserver(() => {
      const r = canvas.getBoundingClientRect();
      loop.resize(r.width, r.height, window.devicePixelRatio);
    });
    ro.observe(canvas);

    const ptrs = new Map<number, Ptr>();
    let pinch: { dist: number; mid: Vec2; zoom: number; cam: Vec2; anchor: Vec2 } | null = null;
    let gestureCancelled = false; // 두 손가락이 닿았던 제스처는 탭/선택으로 처리하지 않음

    const local = (e: PointerEvent): Vec2 => {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const toWorld = (p: Vec2) => loop.toWorld(p);
    /** 화면 점 p 아래에 월드 점 anchor 가 오도록 하는 카메라 (3D 는 원근 때문에 두 번 맞춘다) */
    const anchored = (anchor: Vec2, p: Vec2, zoom: number, from: Vec2): Camera => {
      const c: Camera = { zoom, x: from.x, y: from.y };
      for (let i = 0; i < (loop.view3d ? 3 : 1); i++) {
        const w = loop.toWorld(p, c);
        c.x += anchor.x - w.x; c.y += anchor.y - w.y;
      }
      return c;
    };

    const updateAim = (screen: Vec2, start: Vec2) => {
      const slot = aimRef.current;
      const defId = defenseAt(slot, loop.state);
      if (defId) {
        // 방어 시설 자리 고르기: 사거리 미리보기 + 지을 수 있는 구역
        const w = toWorld(screen);
        const st = loop.state;
        const zones = loop.ctx.mission.map.points
          .filter((p) => p.kind === 'playerBase' || st.points[p.id]?.owner === 'player')
          .map((p) => ({ pos: p.pos, r: p.radius + (p.kind === 'playerBase' ? 380 : 220) }));
        loop.overlay.aim = {
          pos: w, dir: 0, targeting: { type: 'point', previewRadius: unitById.get(defId)?.stats.attackRange ?? 200 },
          color: '#7fd8ff', valid: placementProblem(st, loop.ctx, w) === null, zones, footprint: 30,
        };
        return;
      }
      if (slot === ULT_SLOT) {
        // 4.48 궁극기 조준: 가장 큰 효과 반지름을 금빛으로
        const w = toWorld(screen);
        const u = ultDefOf(loop.state, 'player');
        const m = loop.ctx.mission.map;
        if (u?.targeting.type === 'line' && u.special?.kind === 'abyssShot') {
          // 5.14 테레스 천 길 아래의 화살: 테레스에서 손가락 쪽으로 지도 끝까지
          const h = heroUnit(loop.state);
          const from = h?.pos ?? w;
          const dir = Math.atan2(w.y - from.y, w.x - from.x);
          loop.overlay.aim = {
            pos: { ...from }, dir, targeting: { ...u.targeting, length: Math.max(40, Math.hypot(lineToEdge(loop.ctx, from, dir).x - from.x, lineToEdge(loop.ctx, from, dir).y - from.y)) }, color: '#ff6b5a',
            valid: !!h && w.x >= 0 && w.y >= 0 && w.x <= m.width && w.y <= m.height,
          };
          return;
        }
        if (u?.targeting.type === 'line' && u.special?.kind === 'runawayTrain') {
          // 5.24 폭주 기관차: 끌었다면 끈 곳에서 그 방향으로, 탭이면 누른 곳에서 터지도록 기지 쪽에서 달려온다 (지도 안에서만)
          const moved = dist2(screen, start) > TAP_SLOP * TAP_SLOP;
          const s0 = toWorld(start);
          const from0 = moved ? s0 : (m.points.find((p) => p.kind === 'playerBase')?.pos ?? w);
          const dir = Math.atan2(w.y - from0.y, w.x - from0.x);
          const inside = w.x >= 0 && w.y >= 0 && w.x <= m.width && w.y <= m.height;
          const len = moved ? Math.min(u.targeting.length, rayInside(s0, dir, m.width, m.height)) : Math.min(u.targeting.length, rayInside(w, dir + Math.PI, m.width, m.height));
          const pos = moved ? s0 : { x: w.x - Math.cos(dir) * len, y: w.y - Math.sin(dir) * len };
          loop.overlay.aim = { pos, dir, targeting: { ...u.targeting, length: Math.max(40, len) }, color: '#ffd36b', valid: inside && len >= 150 };
          return;
        }
        if (u?.targeting.type === 'line') {
          // 4.51 선 궁극기(모함 통과): 끌었다면 끈 곳에서 그 방향으로, 탭이면 기지 → 지점 방향으로 그 지점을 가운데 두고
          const k = loop.state.areaMul?.player ?? 1;
          const moved = dist2(screen, start) > TAP_SLOP * TAP_SLOP;
          const from = moved ? toWorld(start) : (m.points.find((p) => p.kind === 'playerBase')?.pos ?? w);
          const dir = Math.atan2(w.y - from.y, w.x - from.x);
          const len = u.targeting.length;
          const pos = moved ? from : { x: w.x - Math.cos(dir) * len / 2, y: w.y - Math.sin(dir) * len / 2 };
          loop.overlay.aim = {
            pos, dir, targeting: { ...u.targeting, width: u.targeting.width * k }, color: '#ffd36b', count: aimSide(u),
            valid: w.x >= 0 && w.y >= 0 && w.x <= m.width && w.y <= m.height,
          };
          return;
        }
        loop.overlay.aim = {
          pos: w, dir: 0, targeting: { type: 'point', previewRadius: (u ? ultRadius(u) : 200) * (u?.targeting.type === 'point' && u.targeting.fixed ? 1 : loop.state.areaMul?.player ?? 1) },
          color: '#ffd36b', valid: w.x >= 0 && w.y >= 0 && w.x <= m.width && w.y <= m.height, count: u ? aimSide(u) : undefined,
        };
        return;
      }
      if (slot === MECHANIC_SLOT) {
        // 고유 장치 조준: 반경 미리보기 + 놓을 수 있는 곳인지 색으로
        const w = toWorld(screen);
        const mm = mechanicOf(loop.state);
        if (mm?.type === 'tempo' || mm?.type === 'writ') { loop.overlay.aim = null; return; } // 5.32 악장 바꾸기는 위쪽 띠에서 고른다: 땅에 원을 그리지 않는다
        if (mm?.type === 'mimic') {
          // 6.2 따라 하기: 들은 스킬의 모양 그대로. 줄 모양이면 누른 곳이 한가운데가 된다
          const t = mimicShape(loop.state), dir = t.type === 'line' ? mimicDir(loop.state, w) : 0;
          loop.overlay.aim = { pos: mimicFrom(t, w, dir), at: w, dir, targeting: t, color: loop.ctx.theme.player, valid: mechanicTargetValid(loop.state, loop.ctx, w), count: mechanicAimSide(loop.state) };
          return;
        }
        if (mm?.type === 'avalanche') {
          // 5.35 눈사태: 굴러갈 길 (손가락에 가장 가까운 내 병력 앞 → 손가락 쪽, 최대 거리까지)
          const from = launchFrom(loop.state, loop.ctx, w, 'player');
          if (from) {
            loop.overlay.aim = {
              pos: from, dir: Math.atan2(w.y - from.y, w.x - from.x), targeting: { type: 'line', length: gdReach(loop.state, 'player', mm.reach), width: mm.startRadius * 2 }, // 눈 둔덕 교리: 짧다
              color: loop.ctx.theme.player, valid: mechanicTargetValid(loop.state, loop.ctx, w),
            };
            return;
          }
        }
        if (mm?.type === 'phalanx') {
          // 5.193 어깨 맞대기: 줄이 설 자리 → 밀고 나갈 길
          const plan = phalanxPlan(loop.state, w);
          if (plan) {
            const half = Math.max(...slotsOf(loop.state.units.filter((u) => plan.uids.includes(u.uid)), plan.ang).map((q) => Math.abs(q.l))) + 14;
            loop.overlay.aim = {
              pos: { x: plan.x, y: plan.y }, dir: plan.ang, targeting: { type: 'line', length: drDocOf(loop.state, 'player') === 'wall' ? 60 : mm.speed * mm.duration + 40, width: half * 2 },
              color: loop.ctx.theme.player, valid: mechanicTargetValid(loop.state, loop.ctx, w), at: w,
            };
            return;
          }
        }
        if (mm?.type === 'windCall' && tmDocOf(loop.state, 'player') !== 'eye') {
          // 5.190 바람 부르기: 가장 가까운 내 병력 → 손가락 쪽으로 열릴 바람길
          const lane = windFrom(loop.state, w);
          if (lane) {
            loop.overlay.aim = {
              pos: { x: lane.x, y: lane.y }, dir: lane.ang, targeting: { type: 'line', length: mm.length, width: mm.width },
              color: loop.ctx.theme.player, valid: mechanicTargetValid(loop.state, loop.ctx, w),
            };
            return;
          }
        }
        if (mm?.type === 'railway') {
          // 5.24 선로 깔기: 시작점을 골랐거나 끄는 중이면 시작점 → 손가락까지 선로 미리보기 (길이는 최대 길이에서 잘림)
          const st = loop.state.mechanic;
          const moved = dist2(screen, start) > TAP_SLOP * TAP_SLOP;
          const from = st.railFrom ?? (moved ? toWorld(start) : null);
          if (from) {
            const map = loop.ctx.mission.map;
            const c = clampTrack(from, w, mm.maxLength, map.width, map.height);
            const len = Math.hypot(c.b.x - c.a.x, c.b.y - c.a.y);
            loop.overlay.aim = {
              pos: c.a, dir: Math.atan2(c.b.y - c.a.y, c.b.x - c.a.x), targeting: { type: 'line', length: Math.max(1, len), width: mm.buffWidth * 2 },
              color: loop.ctx.theme.player, valid: (st.railFrom ? st.charge >= 1 : railStartValid(loop.state, loop.ctx, from)) && len >= RAIL_MIN,
            };
            return;
          }
          loop.overlay.aim = {
            pos: w, dir: 0, targeting: { type: 'point', previewRadius: 40 },
            color: loop.ctx.theme.player, valid: railStartValid(loop.state, loop.ctx, w),
            zones: mechanicPlaceZones(loop.state, loop.ctx) ?? undefined, unionZones: true,
          };
          return;
        }
        if (mm?.type === 'bulkhead') {
          // 5.84 격벽 내리기: 벽이 설 자리를 가로선으로 (문짝 던지기 교리는 날아갈 길)
          const a = bulkAim(loop.state, loop.ctx, mm, w);
          loop.overlay.aim = {
            pos: a.pos, dir: a.dir, targeting: { type: 'line', length: a.length, width: a.width },
            color: loop.ctx.theme.player, valid: mechanicTargetValid(loop.state, loop.ctx, w),
            zones: mechanicPlaceZones(loop.state, loop.ctx) ?? undefined, unionZones: true,
          };
          return;
        }
        loop.overlay.aim = {
          pos: w, dir: 0, targeting: { type: 'point', previewRadius: mechanicAimRadius(loop.state) ?? 60 },
          color: loop.ctx.theme.player, valid: mechanicTargetValid(loop.state, loop.ctx, w), count: mechanicAimSide(loop.state), targets: () => mechanicAimTargets(loop.state, w), tally: () => mechanicAimTally(loop.state, w),
          zones: mechanicPlaceZones(loop.state, loop.ctx) ?? undefined, unionZones: true,
        };
        return;
      }
      const sk = slot !== null ? skillById.get(loop.state.skills[slot]?.skillId ?? '') : undefined;
      if (!sk) return;
      const w = toWorld(screen);
      let dir = 0;
      if (sk.targeting.type === 'line') {
        // 끌었다면 끈 방향, 아니면 아군 기지 → 지점 방향
        const moved = dist2(screen, start) > TAP_SLOP * TAP_SLOP;
        const from = moved ? toWorld(start) : (loop.ctx.mission.map.points.find((p) => p.kind === 'playerBase')?.pos ?? w);
        dir = Math.atan2(w.y - from.y, w.x - from.x);
      }
      let pos = sk.targeting.type === 'line' && dist2(screen, start) > TAP_SLOP * TAP_SLOP ? toWorld(start) : w;
      // 4.45 몸에서 쏘는 스킬(가슴 광선): 사령관에서 손가락 쪽으로
      const hh = sk.fromHero ? heroUnit(loop.state) : undefined;
      if (hh) { pos = { ...hh.pos }; dir = Math.atan2(w.y - hh.pos.y, w.x - hh.pos.x); }
      const m = loop.ctx.mission.map;
      loop.overlay.aim = {
        pos, dir, targeting: scaleTargeting(sk.targeting, loop.state.areaMul?.player ?? 1), color: loop.ctx.theme.player, count: aimSide(sk),
        valid: pos.x >= 0 && pos.y >= 0 && pos.x <= m.width && pos.y <= m.height,
      };
      // (4.28) 영웅형: 사령관 곁에서만 — 쓸 수 있는 원을 보여 주고 밖이면 빨갛게
      // 사령관 몸에서 나가는 스킬은 어느 쪽이든 겨눌 수 있어 원이 필요 없다
      if (!hh && slot !== null && heroBoundSlot(loop.state, slot)) {
        const h = heroUnit(loop.state);
        const r = heroDefOf(loop.state)!.castRange;
        loop.overlay.aim.zones = h ? [{ pos: h.pos, r }] : [];
        loop.overlay.aim.valid &&= heroCastCheck(loop.state, pos) === 'ok';
      }
    };

    const pickUnit = (screen: Vec2) => {
      // 화면에서 비교한다 (3D 는 유닛이 땅 위로 솟아 있으니 위쪽을 눌러도 잡히게)
      let best = null as (typeof loop.state.units)[number] | null;
      let bestD = Infinity;
      const z = loop.camera.zoom;
      for (const u of loop.state.units) {
        if (u.hp <= 0) continue;
        const s = loop.anchorOf(u);
        const r = u.radius * z + TOUCH_PAD;
        const dx = screen.x - s.x, dy = screen.y - s.y;
        const d = dx * dx + dy * dy;
        if (d <= r * r && d < bestD) { bestD = d; best = u; }
      }
      return best;
    };

    // PC 테스트용: 마우스 오른쪽(또는 가운데) 버튼 끌기 = 화면 이동
    let mousePan: { start: Vec2; cam: Vec2; anchor: Vec2 } | null = null;

    const onDown = (e: PointerEvent) => {
      try { canvas.setPointerCapture(e.pointerId); } catch { /* 이미 끝난 포인터 */ }
      const p = local(e);
      if (e.pointerType === 'mouse' && e.button !== 0) {
        mousePan = { start: p, cam: { x: loop.camera.x, y: loop.camera.y }, anchor: toWorld(p) };
        return;
      }
      ptrs.set(e.pointerId, { id: e.pointerId, start: p, cur: p, startedAt: performance.now() });
      if (ptrs.size === 1) {
        gestureCancelled = false;
        if (aimRef.current !== null) updateAim(p, p);
      }
      if (ptrs.size === 2) {
        gestureCancelled = true;
        loop.overlay.dragBox = null;
        const [a, b] = [...ptrs.values()];
        const mid = { x: (a.cur.x + b.cur.x) / 2, y: (a.cur.y + b.cur.y) / 2 };
        pinch = {
          dist: Math.hypot(a.cur.x - b.cur.x, a.cur.y - b.cur.y) || 1,
          mid,
          zoom: loop.camera.zoom,
          cam: { x: loop.camera.x, y: loop.camera.y },
          anchor: toWorld(mid),
        };
      }
    };

    const onMove = (e: PointerEvent) => {
      if (mousePan) {
        const p = local(e);
        loop.setCamera(anchored(mousePan.anchor, p, loop.camera.zoom, loop.camera));
        return;
      }
      const ptr = ptrs.get(e.pointerId);
      if (!ptr) return;
      ptr.cur = local(e);
      if (ptrs.size >= 2 && pinch) {
        const [a, b] = [...ptrs.values()];
        const d = Math.hypot(a.cur.x - b.cur.x, a.cur.y - b.cur.y) || 1;
        const mid = { x: (a.cur.x + b.cur.x) / 2, y: (a.cur.y + b.cur.y) / 2 };
        const zoom = pinch.zoom * (d / pinch.dist);
        // 두 손가락 중심점 아래의 월드 좌표가 고정되도록 카메라 이동
        loop.setCamera(anchored(pinch.anchor, mid, zoom, loop.camera));
        return;
      }
      if (gestureCancelled) return;
      if (aimRef.current !== null) { updateAim(ptr.cur, ptr.start); return; }
      if (cbRef.current.picking) return;
      if (dist2(ptr.cur, ptr.start) > TAP_SLOP * TAP_SLOP) {
        loop.overlay.dragBox = { x0: ptr.start.x, y0: ptr.start.y, x1: ptr.cur.x, y1: ptr.cur.y };
      }
    };

    const onUp = (e: PointerEvent) => {
      if (mousePan) { mousePan = null; return; }
      const ptr = ptrs.get(e.pointerId);
      ptrs.delete(e.pointerId);
      if (ptrs.size < 2) pinch = null;
      if (!ptr || gestureCancelled) {
        if (ptrs.size === 0) gestureCancelled = false;
        return;
      }
      const sel = loop.overlay.selected as Set<number>;

      // 지점 고르기
      if (cbRef.current.picking) {
        const w = toWorld(ptr.cur);
        const m = loop.ctx.mission.map;
        cbRef.current.onPick?.({ x: Math.max(0, Math.min(m.width, w.x)), y: Math.max(0, Math.min(m.height, w.y)) });
        return;
      }

      // 조준 → 발동
      if (aimRef.current !== null) {
        // 5.32 악장 고르기 띠가 열린 채 땅을 누르면 조용히 닫는다
        if (aimRef.current === MECHANIC_SLOT && (mechanicOf(loop.state)?.type === 'tempo' || mechanicOf(loop.state)?.type === 'writ')) { cbRef.current.onAimDone('cast'); return; }
        const aim = loop.overlay.aim;
        if (!aim || !aim.valid) { cbRef.current.onAimDone('fail'); return; }
        const defId = defenseAt(aimRef.current, loop.state);
        if (defId) {
          const r = placeDefense(loop.state, loop.ctx, defId, aim.pos);
          cbRef.current.onAimDone(r.ok ? 'cast' : 'fail');
          return;
        }
        if (aimRef.current === ULT_SLOT) {
          const ru = ultDefOf(loop.state, 'player');
          const r = castUlt(loop.state, loop.ctx, 'player', aim.pos, aim.dir, ru?.special?.kind === 'runawayTrain' && aim.targeting.type === 'line' ? aim.targeting.length : undefined);
          cbRef.current.onAimDone(r.ok ? 'cast' : 'fail');
          return;
        }
        if (aimRef.current === MECHANIC_SLOT && mechanicOf(loop.state)?.type === 'railway') {
          // 5.24 선로 깔기: 끌었으면 한 번에 두 점, 아니면 누를 때마다 시작점 → 끝점
          const st = loop.state.mechanic;
          if (aim.targeting.type === 'line') {
            const end = { x: aim.pos.x + Math.cos(aim.dir) * aim.targeting.length, y: aim.pos.y + Math.sin(aim.dir) * aim.targeting.length };
            const r = st.railFrom ? useMechanicAt(loop.state, loop.ctx, end) : layTrack(loop.state, loop.ctx, aim.pos, end);
            cbRef.current.onAimDone(r.ok ? 'cast' : 'fail');
            return;
          }
          const r = useMechanicAt(loop.state, loop.ctx, aim.at && mechanicOf(loop.state)?.type === 'mimic' ? aim.at : aim.pos);
          if (r.ok && r.pending) { cbRef.current.onSelectionChange(); return; } // 시작점만 정했다: 조준을 이어 간다
          cbRef.current.onAimDone(r.ok ? 'cast' : 'fail');
          return;
        }
        if (aimRef.current === MECHANIC_SLOT && mechanicOf(loop.state)?.type === 'avalanche' && aim.targeting.type === 'line') {
          // 5.35 눈사태: 보인 길 그대로 (시작점 → 그 방향)
          const to = { x: aim.pos.x + Math.cos(aim.dir) * aim.targeting.length, y: aim.pos.y + Math.sin(aim.dir) * aim.targeting.length };
          const r = useAvalanche(loop.state, loop.ctx, to, 'player', aim.pos);
          if (r.ok) loop.state.sounds.push({ kind: 'ready' });
          cbRef.current.onAimDone(r.ok ? 'cast' : 'fail');
          return;
        }
        if (aimRef.current === MECHANIC_SLOT && mechanicOf(loop.state)?.type === 'phalanx' && aim.targeting.type === 'line') {
          // 5.193 어깨 맞대기: 손가락이 있던 자리로 다시 셈한다 (보인 줄과 같다)
          const r = callPhalanx(loop.state, aim.at ?? aim.pos, 'player');
          if (r.ok) loop.state.sounds.push({ kind: 'ready' });
          cbRef.current.onAimDone(r.ok ? 'cast' : 'fail');
          return;
        }
        if (aimRef.current === MECHANIC_SLOT && mechanicOf(loop.state)?.type === 'windCall' && aim.targeting.type === 'line') {
          // 5.190 바람 부르기: 보인 길 그대로
          const at = { x: aim.pos.x + Math.cos(aim.dir) * (WIND_BACK + 60), y: aim.pos.y + Math.sin(aim.dir) * (WIND_BACK + 60) };
          const r = callWind(loop.state, loop.ctx, at, 'player', { x: aim.pos.x, y: aim.pos.y, ang: aim.dir });
          if (r.ok) loop.state.sounds.push({ kind: 'ready' });
          cbRef.current.onAimDone(r.ok ? 'cast' : 'fail');
          return;
        }
        if (aimRef.current === MECHANIC_SLOT) {
          // 5.84 격벽: 보인 가로선의 가운데
          const mid = aim.targeting.type === 'line' ? { x: aim.pos.x + Math.cos(aim.dir) * aim.targeting.length / 2, y: aim.pos.y + Math.sin(aim.dir) * aim.targeting.length / 2 } : aim.pos;
          const r = useMechanicAt(loop.state, loop.ctx, mid);
          cbRef.current.onAimDone(r.ok ? 'cast' : 'fail');
          return;
        }
        const r = castSkill(loop.state, loop.ctx, aimRef.current, aim.pos, aim.dir);
        cbRef.current.onAimDone(r.ok ? 'cast' : 'fail', r.ok ? undefined : r.why);
        return;
      }

      // 범위 선택
      const box = loop.overlay.dragBox;
      if (box) {
        loop.overlay.dragBox = null;
        const x0 = Math.min(box.x0, box.x1), x1 = Math.max(box.x0, box.x1);
        const y0 = Math.min(box.y0, box.y1), y1 = Math.max(box.y0, box.y1);
        const picked = loop.state.units.filter((u) => {
          if (u.controller !== 'player' || u.hp <= 0) return false;
          const s = loop.anchorOf(u);
          return s.x >= x0 && s.x <= x1 && s.y >= y0 && s.y <= y1;
        });
        if (picked.length) {
          sel.clear();
          picked.forEach((u) => sel.add(u.uid));
          cbRef.current.onSelectionChange();
        }
        return;
      }

      // 탭
      const u = pickUnit(ptr.cur);
      const world = toWorld(ptr.cur);
      // 5.13 오연: 세워 둔 종을 누르면 울린다 (쉬는 중이면 평소 탭처럼)
      if (u && bellOwner(loop.state, u.uid) === 'player' && ringBell(loop.state, u.uid)) {
        loop.overlay.markers.push({ pos: { ...u.pos }, age: 0, kind: 'attack' });
        cbRef.current.onSelectionChange();
        return;
      }
      if (u && u.controller === 'player') {
        sel.clear();
        sel.add(u.uid);
        cbRef.current.onSelectionChange();
      } else if (u && u.side === 'enemy' && sel.size) {
        commandAttack(loop.state, sel, u.uid);
        loop.overlay.markers.push({ pos: { ...u.pos }, age: 0, kind: 'attack' });
      } else if (sel.size) {
        // 5.8.1 빈 땅 탭은 이동(적을 무시하고 감). [공격 이동]을 켠 뒤의 탭만 가는 길의 적과 싸운다
        // 5.11 기본 동작(설정)을 패드 버튼이 한 번 뒤집는다
        const toggled = cbRef.current.attackMoving;
        // 5.44 부서지는 벽을 누르면 그 벽을 부수러 간다
        const wall = wallAt(loop.state, loop.ctx, world);
        if (wall) markWall(loop.state, loop.ctx, wall.id);
        const atk = !!wall || tapIsAttack(loadTapAttack(), toggled);
        const held = commandMove(loop.state, sel, world, atk);
        if (toggled) cbRef.current.onAttackMoveDone?.();
        if (held > 0 && held >= [...sel].filter((id) => loop.state.units.some((x) => x.uid === id && x.hp > 0)).length) cbRef.current.onSiegeHeld?.();
        else loop.overlay.markers.push({ pos: world, age: 0, kind: atk ? 'attack' : 'move' });
      }
    };

    const onCancel = (e: PointerEvent) => {
      ptrs.delete(e.pointerId);
      loop.overlay.dragBox = null;
      if (ptrs.size < 2) pinch = null;
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const p = { x: e.offsetX, y: e.offsetY };
      const before = toWorld(p);
      const zoom = loop.camera.zoom * Math.exp(-e.deltaY * 0.0015);
      loop.setCamera(anchored(before, p, zoom, loop.camera));
    };

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onCancel);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    const noMenu = (e: Event) => e.preventDefault(); // 롱프레스 시 브라우저 메뉴 방지
    canvas.addEventListener('contextmenu', noMenu);

    return () => {
      ro.disconnect();
      loop.detach();
      loop.onView3DLost = null;
      glCanvas?.remove();
      alive = false;
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onCancel);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('contextmenu', noMenu);
    };
  }, [loop]);

  return (
    <>
      <canvas ref={ref} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', touchAction: 'none' }} />
      {stage === 'loading' && <div style={{ position: 'absolute', inset: 0, zIndex: 40 }}><BattleLoading mission={loop.ctx.mission} commanderId={loop.state.loadout.mainCommanderId} deputyId={loop.state.loadout.deputyId} allyId={loop.state.loadout.allyId} /></div>}
      {stage !== 'ready' && stage !== 'loading' && (
        <div role="status" style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', pointerEvents: 'none', zIndex: 4 }}>
          <div className="cut" style={{ maxWidth: '70%', padding: '14px 20px', background: 'rgba(16,23,34,0.94)', boxShadow: 'inset 0 0 0 1px var(--line)', color: 'var(--ink)', fontSize: 16, lineHeight: 1.5, textAlign: 'center' }}>
            {stage === 'nogl' ? '이 기기(또는 브라우저 설정)에서는 3D 화면을 띄울 수 없어 전투를 진행할 수 없습니다. 브라우저를 최신으로 올리거나 하드웨어 가속을 켜 주세요.'
              : stage === 'fail' ? '3D 전장을 준비하지 못했습니다. 인터넷 연결을 확인하고 전투를 다시 시작해 주세요.'
              : '3D 화면에 오류가 계속 나서 멈췄습니다. 전투를 나갔다가 이어 하기로 다시 들어와 주세요.'}
          </div>
        </div>
      )}
      {meter && (
        <div style={{ position: 'absolute', right: 10, top: 192, whiteSpace: 'pre-line', textAlign: 'right', padding: '4px 8px', borderRadius: 3, background: 'rgba(15,16,14,0.75)', color: '#f3f5f8', font: '600 12px/1.45 Pretendard, sans-serif', pointerEvents: 'none', zIndex: 5 }}>{meter}</div>
      )}
    </>
  );
}
