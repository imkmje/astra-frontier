/** 카메라 좌표 변환 — 렌더러와 터치 입력이 같은 식을 쓰도록 한곳에 둔다 */
import type { Camera, Vec2, Viewport } from './types';

export function worldToScreen(p: Vec2, cam: Camera, vp: Viewport): Vec2 {
  return { x: (p.x - cam.x) * cam.zoom + vp.width / 2, y: (p.y - cam.y) * cam.zoom + vp.height / 2 };
}

export function screenToWorld(p: Vec2, cam: Camera, vp: Viewport): Vec2 {
  return { x: (p.x - vp.width / 2) / cam.zoom + cam.x, y: (p.y - vp.height / 2) / cam.zoom + cam.y };
}

/** 맵 전체가 화면 안에 들어오는 배율 */
export function fitZoom(mapW: number, mapH: number, vp: Viewport, margin = 0.96): number {
  return Math.min(vp.width / mapW, vp.height / mapH) * margin;
}

/** 줌 한계와 맵 밖으로 너무 나가지 않도록 카메라 보정 */
export function clampCamera(cam: Camera, mapW: number, mapH: number, vp: Viewport, maxZoom = 2.5, mag = 1): Camera {
  // mag: 화면이 같은 zoom 에서 얼마나 더 당겨 보이는가 (3D 는 1 보다 크다). 가장 멀리 뺐을 때 맵 전체가 들어오도록 나눠 준다
  const minZoom = fitZoom(mapW, mapH, vp, 0.9) / mag;
  const zoom = Math.min(Math.max(minZoom, maxZoom), Math.max(minZoom, cam.zoom));
  const halfW = vp.width / 2 / (zoom * mag);
  const halfH = vp.height / 2 / (zoom * mag);
  // 화면이 맵보다 크면 중앙 고정, 아니면 가장자리까지만 이동
  const x = halfW * 2 >= mapW ? mapW / 2 : Math.min(mapW - halfW, Math.max(halfW, cam.x));
  const y = halfH * 2 >= mapH ? mapH / 2 : Math.min(mapH - halfH, Math.max(halfH, cam.y));
  return { x, y, zoom };
}
