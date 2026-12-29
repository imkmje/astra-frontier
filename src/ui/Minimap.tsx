/**
 * 미니맵: 전장 전체를 작게 보여 주고, 누르거나 끌면 그 지점으로 화면을 옮긴다.
 * 아군 = 사령관 색 점, 적 = 붉은 점, 지금 목표 = 금색 고리, 철수 지점 = 하늘빛 원, 추격 표적·보스 = 깜빡이는 마름모, 곧 올 공세 = 깜빡이는 삼각형, 흰 테두리 = 지금 보이는 화면.
 * HUD 갱신(초당 10회)마다 다시 그린다 — 전장 캔버스와 따로 놀아도 충분히 부드럽다.
 */
import { cartPos, pushEnds } from '../engine/push';
import { breachMood } from '../render3d/arrive';
import { baseAlarmOf } from '../engine/radio';
import { purgeMarks } from '../engine/objectives';
import { useEffect, useRef, type PointerEvent } from 'react';
import type { GameLoop } from '../engine/loop';
import type { WaveForecast } from '../engine/types';
import { unitById } from '../data/registry';
import { beamsOf, gateOpen, gatePoly, solidOf } from '../engine/fieldWorks';
import { ALLY_COLOR, GOAL_COLORS } from '../engine/renderer';

const MAX_W = 200;
const MAX_H = 124;
const URGENT = 15;

/** 내 편 색이 붉은 사령관은 적 표시(붉은색)와 헷갈리므로 작은 지도에서만 흰색으로 그린다 */
export function ownColor(hex: string): string {
  const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  return r > 200 && g < 150 && b < 130 ? '#f3f5f8' : hex;
}

export function Minimap({ loop, forecast, objectivePointId }: { loop: GameLoop; forecast: WaveForecast[]; objectivePointId: string | null }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const m = loop.ctx.mission.map;
  const k = Math.min(MAX_W / m.width, MAX_H / m.height);
  const W = Math.round(m.width * k);
  const H = Math.round(m.height * k);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (c.width !== W * dpr) { c.width = W * dpr; c.height = H * dpr; }
    const g = c.getContext('2d');
    if (!g) return;
    const s = loop.state;
    const t = performance.now() / 1000;
    const P = (x: number, y: number) => [x * k, y * k] as const;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#0b1019';
    g.fillRect(0, 0, W, H);

    // 5.44 움직이는 전장이 있는 작전: 바위·골짜기·다리·벽·빛길
    if (m.terrain.gates || m.terrain.chasms) {
      const fill = (poly: ReadonlyArray<{ x: number; y: number }>, col: string) => { g.fillStyle = col; g.beginPath(); for (const v of poly) g.lineTo(v.x * k, v.y * k); g.closePath(); g.fill(); };
      for (const p of solidOf(loop.ctx.mission)) fill(p, '#3c352c');
      for (const p of m.terrain.chasms ?? []) fill(p, '#23344e');
      for (const q of m.terrain.gates ?? []) { const open = gateOpen(s, q.id); fill(gatePoly(q), q.kind === 'bridge' ? (open ? '#c8b68c' : '#23344e') : open ? '#0b1019' : '#a07a3c'); }
    }
    for (const b of beamsOf(s, loop.ctx)) { g.strokeStyle = b.side === 'player' ? '#ffe6a0' : '#ff5c5c'; g.lineWidth = 2; g.beginPath(); g.moveTo(b.a.pos.x * k, b.a.pos.y * k); g.lineTo(b.b.pos.x * k, b.b.pos.y * k); g.stroke(); }

    // 선로
    g.strokeStyle = '#4a4944'; g.lineWidth = 2;
    for (const path of m.paths) {
      g.beginPath();
      path.points.forEach((id, i) => {
        const p = m.points.find((q) => q.id === id);
        if (!p) return;
        const [x, y] = P(p.pos.x, p.pos.y);
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      });
      g.stroke();
    }

    // 지점
    const accent = ownColor(loop.ctx.theme.player);
    for (const p of m.points) {
      if (p.kind === 'waypoint' || p.kind === 'spawn') continue;
      const [x, y] = P(p.pos.x, p.pos.y);
      const owner = s.points[p.id]?.owner;
      const col = owner === 'player' ? accent : owner === 'enemy' ? '#ff5c5c' : '#a5afbe';
      g.fillStyle = col; g.strokeStyle = col; g.lineWidth = 1.5;
      if (p.kind === 'playerBase') {
        g.fillRect(x - 5, y - 5, 10, 10);
        // 5.124 기지가 맞는 동안 붉은 테두리가 커졌다 작아졌다 한다
        if (baseAlarmOf(s, loop.ctx)) { const r = 8 + 3 * Math.abs(Math.sin(s.time * 4)); g.strokeStyle = '#ff6a4a'; g.lineWidth = 2; g.strokeRect(x - r, y - r, r * 2, r * 2); g.lineWidth = 1; }
        continue;
      }
      if (p.kind === 'alloyNode') { g.strokeStyle = owner ? col : '#d4d3ce'; g.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; g.lineTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5); } g.closePath(); if (owner) { g.globalAlpha = 0.4; g.fill(); g.globalAlpha = 1; } g.stroke(); continue; }
      if (p.kind === 'relic') { g.strokeStyle = owner ? col : '#ffd36b'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 2.6 : 6; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); g.globalAlpha = owner ? 0.6 : 0.3; g.fillStyle = owner ? col : '#ffd36b'; g.fill(); g.globalAlpha = 1; g.stroke(); continue; }
      if (p.kind === 'core') { g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x + 6, y); g.lineTo(x, y + 6); g.lineTo(x - 6, y); g.closePath(); g.fill(); continue; }
      g.beginPath(); g.arc(x, y, Math.max(3, p.radius * k), 0, Math.PI * 2);
      if (owner) { g.globalAlpha = 0.35; g.fill(); g.globalAlpha = 1; }
      g.stroke();
    }

    // 5.146 적이 나오는 자리: 올 공세가 남았으면 붉은 쐐기, 예고 중이면 맥박치고, 다 지나갔으면 잿빛
    for (const p of m.points) {
      if (p.kind !== 'spawn') continue;
      const ws = loop.ctx.mission.waves.filter((w) => w.spawnPointId === p.id && !w.allied);
      if (!ws.length) continue;
      // 곧 올 공세의 삼각형이 같은 자리에 뜨면 그것만 보인다 (둘이 겹쳐 복잡해 보이지 않게)
      if (forecast.some((f) => f.pos && Math.abs(f.pos.x - p.pos.x) < 1 && Math.abs(f.pos.y - p.pos.y) < 1)) continue;
      const mood = breachMood(s, ws), [x, y] = P(p.pos.x, p.pos.y), r = 4 + (mood.warn > 0 ? 1.5 * Math.abs(Math.sin(t * (2 + mood.warn * 3))) : 0);
      g.fillStyle = mood.spent ? '#5b5850' : mood.warn > 0 ? '#ff7a4a' : '#b8483e';
      g.beginPath(); g.moveTo(x, y + r); g.lineTo(x + r, y - r * 0.8); g.lineTo(x - r, y - r * 0.8); g.closePath(); g.fill();
    }

    // 5.147 수레 밀기: 수레가 다니는 길과 지금 자리
    if (loop.ctx.mission.push) {
      const e = pushEnds(loop.ctx), at = cartPos(s, loop.ctx);
      if (e && at) {
        const [ax, ay] = P(e.a.x, e.a.y), [bx, by] = P(e.b.x, e.b.y), [x, y] = P(at.x, at.y);
        g.strokeStyle = 'rgba(235,229,213,0.45)'; g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
        g.fillStyle = '#f3f5f8'; g.strokeStyle = '#14110d'; g.lineWidth = 1;
        g.fillRect(x - 4.5, y - 3.5, 9, 7); g.strokeRect(x - 4.5, y - 3.5, 9, 7);
      }
    }

    // 지금 목표 지점
    if (objectivePointId) {
      const p = m.points.find((q) => q.id === objectivePointId);
      if (p) {
        const [x, y] = P(p.pos.x, p.pos.y);
        g.strokeStyle = '#ffb39a'; g.lineWidth = 2;
        g.beginPath(); g.arc(x, y, 8 + Math.sin(t * 4) * 2, 0, Math.PI * 2); g.stroke();
      }
    }

    // 움직이는 목표: 철수 지점(하늘빛 원) · 도주로 출구(붉은 X) · 보스 출현 예고(깜빡이는 붉은 원)
    const ob = s.outcome === 'running' ? loop.ctx.mission.objectives[s.objectiveIndex] : undefined;
    if (ob?.type === 'escape') {
      const [x, y] = P(ob.zone.pos.x, ob.zone.pos.y);
      g.strokeStyle = GOAL_COLORS.escape; g.fillStyle = GOAL_COLORS.escape; g.lineWidth = 1.5;
      g.globalAlpha = 0.25; g.beginPath(); g.arc(x, y, Math.max(5, ob.zone.radius * k), 0, Math.PI * 2); g.fill();
      g.globalAlpha = 1; g.beginPath(); g.arc(x, y, Math.max(5, ob.zone.radius * k) + Math.sin(t * 4), 0, Math.PI * 2); g.stroke();
    } else if (ob?.type === 'chase') {
      const path = m.paths.find((q) => q.id === ob.pathId);
      const ex = path && m.points.find((q) => q.id === path.points[path.points.length - 1]);
      if (ex) {
        const [x, y] = P(ex.pos.x, ex.pos.y);
        g.strokeStyle = GOAL_COLORS.boss; g.lineWidth = 2;
        g.beginPath(); g.moveTo(x - 4, y - 4); g.lineTo(x + 4, y + 4); g.moveTo(x + 4, y - 4); g.lineTo(x - 4, y + 4); g.stroke();
      }
    } else if (ob?.type === 'bossRush' && s.bossRush?.obId === ob.id && s.bossRush.uid === null && s.bossRush.nextAt !== null) {
      const next = ob.stages[s.bossRush.stage];
      const pos = next && (typeof next.spawnAt === 'string' ? m.points.find((q) => q.id === next.spawnAt)?.pos : next.spawnAt);
      if (pos) {
        const [x, y] = P(pos.x, pos.y);
        g.strokeStyle = GOAL_COLORS.boss; g.lineWidth = 2;
        g.globalAlpha = 0.5 + 0.5 * Math.sin(t * 6);
        g.beginPath(); g.arc(x, y, 7, 0, Math.PI * 2); g.stroke();
        g.globalAlpha = 1;
      }
    }
    // 추격 표적·보스: 다른 유닛보다 크게, 깜빡이는 마름모
    const marked = ob?.type === 'chase' && s.chase?.obId === ob.id ? s.chase.uid : ob?.type === 'bossRush' && s.bossRush?.obId === ob.id ? s.bossRush.uid : null;
    const marks = marked !== null ? [marked] : purgeMarks(s, ob);

    // 떨어진 상자·별 조각 (5.133), 별이 떨어질 자리
    for (const c of s.crates ?? []) {
      const [x, y] = P(c.pos.x, c.pos.y);
      g.fillStyle = '#ffe08a';
      g.beginPath(); g.moveTo(x, y - 3); g.lineTo(x + 3, y); g.lineTo(x, y + 3); g.lineTo(x - 3, y); g.closePath(); g.fill();
    }
    for (const f of s.falling ?? []) {
      if (!f.warned) continue;
      const [x, y] = P(f.pos.x, f.pos.y);
      g.strokeStyle = '#ff7a5c'; g.lineWidth = 1.2;
      g.beginPath(); g.arc(x, y, Math.max(3, f.r * k), 0, Math.PI * 2); g.stroke();
    }

    // 유닛
    for (const u of s.units) {
      if (u.hp <= 0 || u.riftHeld) continue;
      const [x, y] = P(u.pos.x, u.pos.y);
      const big = unitById.get(u.defId)?.tags.includes('boss');
      g.fillStyle = u.side === 'enemy' ? '#ff5c5c' : u.controller === 'player' ? accent : ALLY_COLOR;
      const r = big ? 4 : 1.6;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }

    for (const id of marks) {
      const u = s.units.find((x) => x.uid === id && x.hp > 0);
      if (u) {
        const [x, y] = P(u.pos.x, u.pos.y);
        const r = 6 + Math.sin(t * 6) * 1.5;
        g.fillStyle = ob?.type === 'chase' ? GOAL_COLORS.chase : GOAL_COLORS.boss; g.strokeStyle = '#fff'; g.lineWidth = 1;
        g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.closePath(); g.fill(); g.stroke();
      }
    }

    // 곧 올 공세 (등장 지점)
    for (const f of forecast) {
      if (!f.pos) continue;
      const [x, y] = P(f.pos.x, f.pos.y);
      const urgent = f.secondsUntil <= URGENT;
      g.globalAlpha = urgent ? 0.55 + 0.45 * Math.sin(t * 8) : 0.9;
      g.fillStyle = urgent ? '#ff5c5c' : '#ffb39a';
      g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x + 6, y + 5); g.lineTo(x - 6, y + 5); g.closePath(); g.fill();
      g.globalAlpha = 1;
    }

    // 집결지
    if (s.rally) {
      const [x, y] = P(s.rally.x, s.rally.y);
      g.strokeStyle = '#f3f5f8'; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 9); g.stroke();
      g.fillStyle = accent; g.beginPath(); g.moveTo(x, y - 9); g.lineTo(x + 6, y - 7); g.lineTo(x, y - 5); g.fill();
    }

    // 지금 보이는 화면
    const cam = loop.camera, vp = loop.viewport;
    const hw = vp.width / 2 / cam.zoom, hh = vp.height / 2 / cam.zoom;
    g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 1;
    if (loop.view3d) {
      // 3D: 화면 네 귀퉁이가 땅에 닿는 곳 (먼 쪽이 넓은 사다리꼴)
      const c = [[0, 0], [vp.width, 0], [vp.width, vp.height], [0, vp.height]].map(([sx, sy]) => loop.toWorld({ x: sx, y: sy }));
      g.beginPath();
      c.forEach((q, i) => { const x = Math.max(0, Math.min(W, q.x * k)), y = Math.max(0, Math.min(H, q.y * k)); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
      g.closePath(); g.stroke();
    } else {
      g.strokeRect((cam.x - hw) * k + 0.5, (cam.y - hh) * k + 0.5, hw * 2 * k, hh * 2 * k);
    }
    g.strokeStyle = '#2c3848';
    g.strokeRect(0.5, 0.5, W - 1, H - 1);
  });

  const moveTo = (e: PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * m.width;
    const y = ((e.clientY - r.top) / r.height) * m.height;
    loop.setCamera({ ...loop.camera, x, y });
  };

  return (
    <canvas ref={ref} className="cut" aria-label="미니맵: 누르거나 끌어서 화면 이동"
      style={{ width: W, height: H, display: 'block', touchAction: 'none', pointerEvents: 'auto', background: '#0b1019' }}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); moveTo(e); }}
      onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) moveTo(e); }}
      onContextMenu={(e) => e.preventDefault()}
    />
  );
}
