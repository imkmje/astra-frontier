/**
 * 전장 캔버스 + 터치 입력.
 *  한 손가락 탭   : 아군 = 선택 / 적 = 집중 공격 / 빈 땅 = 공격 이동
 *  한 손가락 끌기 : 범위 선택
 *  두 손가락      : 화면 이동 + 확대·축소
 *  조준 모드      : 누르는 동안 범위 미리보기, 손을 떼면 발동
 *  지점 고르기    : (집결지 지정 등) 탭한 월드 좌표를 onPick 으로 넘긴다
 * 호버는 쓰지 않는다. 마우스도 같은 Pointer Events 로 동작(PC 테스트용, 휠 = 확대·축소).
 */
import { useEffect, useRef } from 'react';
import { skillById, unitById } from '../data/registry';
import { renderOpts } from '../engine/renderer';
import type { LightLayer } from '../render/lightLayer';
import { loadGfx } from '../store/gfx';
import { screenToWorld } from '../engine/camera';
import { dist2 } from '../engine/combat';
import type { GameLoop } from '../engine/loop';
import { castSkill, commandAttack, commandMove } from '../engine/simulation';
import { MECHANIC_SLOT, mechanicAimRadius, mechanicTargetValid, useMechanicAt } from '../engine/mechanics';
import { defenseAt, placeDefense, placementProblem } from '../engine/defenses';
import type { Vec2 } from '../engine/types';

const TAP_SLOP = 12;          // 이만큼(px) 움직이면 탭이 아니라 끌기
const TOUCH_PAD = 16;         // 손가락 오차 보정: 유닛 판정 반경에 더하는 화면 px

interface Props {
  loop: GameLoop;
  aimingSlot: number | null;
  onAimDone: (result: 'cast' | 'fail' | 'cancel') => void;
  onSelectionChange: () => void;
  /** 켜져 있으면 다음 탭 위치를 넘긴다 (선택·명령 대신) */
  picking?: boolean;
  onPick?: (world: Vec2) => void;
}

interface Ptr { id: number; start: Vec2; cur: Vec2; startedAt: number }

export function BattlefieldCanvas({ loop, aimingSlot, onAimDone, onSelectionChange, picking = false, onPick }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const aimRef = useRef(aimingSlot);
  aimRef.current = aimingSlot;
  const cbRef = useRef({ onAimDone, onSelectionChange, onPick, picking });
  cbRef.current = { onAimDone, onSelectionChange, onPick, picking };

  // 조준 모드 해제 시 미리보기 제거
  useEffect(() => { if (aimingSlot === null) loop.overlay.aim = null; }, [aimingSlot, loop]);

  useEffect(() => {
    const canvas = ref.current!;
    // 그래픽 품질: 절전이 아니면 GPU 빛 층을 겹친다. 준비되기 전·실패하면 Canvas 2D 가 빛까지 그린다
    const gfx = loadGfx();
    renderOpts.gpu = false;
    renderOpts.scorch = gfx !== 'saver';
    renderOpts.shadows = gfx !== 'saver';
    loop.maxDpr = gfx === 'saver' ? 1.5 : 2;
    let lights: LightLayer | null = null;
    let alive = true;
    if (gfx !== 'saver') {
      // PixiJS 는 크기가 커서 전투에 들어올 때만 따로 불러온다
      void import('../render/lightLayer').then(async ({ LightLayer }) => {
        if (!alive) return;
        const layer = new LightLayer();
        lights = layer;
        const r0 = canvas.getBoundingClientRect();
        const ok = await layer.init(canvas, Math.max(1, r0.width), Math.max(1, r0.height), gfx);
        if (!ok || !alive || lights !== layer) return;
        loop.lights = layer;
        renderOpts.gpu = true;
      }).catch(() => { /* 빛 층 없이 계속 */ });
    }
    loop.attach(canvas);

    const ro = new ResizeObserver(() => {
      const r = canvas.getBoundingClientRect();
      loop.resize(r.width, r.height, window.devicePixelRatio);
      lights?.resize(r.width, r.height);
    });
    ro.observe(canvas);

    const ptrs = new Map<number, Ptr>();
    let pinch: { dist: number; mid: Vec2; zoom: number; cam: Vec2 } | null = null;
    let gestureCancelled = false; // 두 손가락이 닿았던 제스처는 탭/선택으로 처리하지 않음

    const local = (e: PointerEvent): Vec2 => {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const toWorld = (p: Vec2) => screenToWorld(p, loop.camera, loop.viewport);

    const updateAim = (screen: Vec2, start: Vec2) => {
      const slot = aimRef.current;
      const defId = defenseAt(slot);
      if (defId) {
        // 방어 시설 자리 고르기: 사거리 미리보기 + 지을 수 있는 구역
        const w = toWorld(screen);
        const st = loop.state;
        const zones = loop.ctx.mission.map.points
          .filter((p) => p.kind === 'playerBase' || st.points[p.id]?.owner === 'player')
          .map((p) => ({ pos: p.pos, r: p.radius + (p.kind === 'playerBase' ? 380 : 220) }));
        loop.overlay.aim = {
          pos: w, dir: 0, targeting: { type: 'point', previewRadius: unitById.get(defId)?.stats.attackRange ?? 200 },
          color: loop.ctx.theme.player, valid: placementProblem(st, loop.ctx, w) === null, zones,
        };
        return;
      }
      if (slot === MECHANIC_SLOT) {
        // 고유 장치 조준: 반경 미리보기 + 놓을 수 있는 곳인지 색으로
        const w = toWorld(screen);
        loop.overlay.aim = {
          pos: w, dir: 0, targeting: { type: 'point', previewRadius: mechanicAimRadius(loop.state) ?? 60 },
          color: loop.ctx.theme.player, valid: mechanicTargetValid(loop.state, loop.ctx, w),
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
      const pos = sk.targeting.type === 'line' && dist2(screen, start) > TAP_SLOP * TAP_SLOP ? toWorld(start) : w;
      const m = loop.ctx.mission.map;
      loop.overlay.aim = {
        pos, dir, targeting: sk.targeting, color: loop.ctx.theme.player,
        valid: pos.x >= 0 && pos.y >= 0 && pos.x <= m.width && pos.y <= m.height,
      };
    };

    const pickUnit = (screen: Vec2) => {
      const w = toWorld(screen);
      const pad = TOUCH_PAD / loop.camera.zoom;
      let best = null as (typeof loop.state.units)[number] | null;
      let bestD = Infinity;
      for (const u of loop.state.units) {
        const d = dist2(u.pos, w);
        if (d <= (u.radius + pad) ** 2 && d < bestD) { bestD = d; best = u; }
      }
      return best;
    };

    // PC 테스트용: 마우스 오른쪽(또는 가운데) 버튼 끌기 = 화면 이동
    let mousePan: { start: Vec2; cam: Vec2 } | null = null;

    const onDown = (e: PointerEvent) => {
      canvas.setPointerCapture(e.pointerId);
      const p = local(e);
      if (e.pointerType === 'mouse' && e.button !== 0) {
        mousePan = { start: p, cam: { x: loop.camera.x, y: loop.camera.y } };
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
        pinch = {
          dist: Math.hypot(a.cur.x - b.cur.x, a.cur.y - b.cur.y) || 1,
          mid: { x: (a.cur.x + b.cur.x) / 2, y: (a.cur.y + b.cur.y) / 2 },
          zoom: loop.camera.zoom,
          cam: { x: loop.camera.x, y: loop.camera.y },
        };
      }
    };

    const onMove = (e: PointerEvent) => {
      if (mousePan) {
        const p = local(e);
        loop.setCamera({ ...loop.camera, x: mousePan.cam.x - (p.x - mousePan.start.x) / loop.camera.zoom, y: mousePan.cam.y - (p.y - mousePan.start.y) / loop.camera.zoom });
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
        const vp = loop.viewport;
        const anchorX = (pinch.mid.x - vp.width / 2) / pinch.zoom + pinch.cam.x;
        const anchorY = (pinch.mid.y - vp.height / 2) / pinch.zoom + pinch.cam.y;
        loop.setCamera({ zoom, x: anchorX - (mid.x - vp.width / 2) / zoom, y: anchorY - (mid.y - vp.height / 2) / zoom });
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
        const aim = loop.overlay.aim;
        if (!aim || !aim.valid) { cbRef.current.onAimDone('fail'); return; }
        const defId = defenseAt(aimRef.current);
        if (defId) {
          const r = placeDefense(loop.state, loop.ctx, defId, aim.pos);
          cbRef.current.onAimDone(r.ok ? 'cast' : 'fail');
          return;
        }
        if (aimRef.current === MECHANIC_SLOT) {
          const r = useMechanicAt(loop.state, loop.ctx, aim.pos);
          cbRef.current.onAimDone(r.ok ? 'cast' : 'fail');
          return;
        }
        const r = castSkill(loop.state, loop.ctx, aimRef.current, aim.pos, aim.dir);
        cbRef.current.onAimDone(r.ok ? 'cast' : 'fail');
        return;
      }

      // 범위 선택
      const box = loop.overlay.dragBox;
      if (box) {
        loop.overlay.dragBox = null;
        const a = toWorld({ x: Math.min(box.x0, box.x1), y: Math.min(box.y0, box.y1) });
        const b = toWorld({ x: Math.max(box.x0, box.x1), y: Math.max(box.y0, box.y1) });
        const picked = loop.state.units.filter((u) =>
          u.controller === 'player' && u.pos.x >= a.x && u.pos.x <= b.x && u.pos.y >= a.y && u.pos.y <= b.y);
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
      if (u && u.controller === 'player') {
        sel.clear();
        sel.add(u.uid);
        cbRef.current.onSelectionChange();
      } else if (u && u.side === 'enemy' && sel.size) {
        commandAttack(loop.state, sel, u.uid);
        loop.overlay.markers.push({ pos: { ...u.pos }, age: 0, kind: 'attack' });
      } else if (sel.size) {
        commandMove(loop.state, sel, world, true);
        loop.overlay.markers.push({ pos: world, age: 0, kind: 'move' });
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
      const vp = loop.viewport;
      loop.setCamera({ zoom, x: before.x - (p.x - vp.width / 2) / zoom, y: before.y - (p.y - vp.height / 2) / zoom });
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
      alive = false;
      loop.lights = null;
      renderOpts.gpu = false;
      lights?.destroy();
      lights = null;
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onCancel);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('contextmenu', noMenu);
    };
  }, [loop]);

  return <canvas ref={ref} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', touchAction: 'none' }} />;
}
