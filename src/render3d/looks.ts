/**
 * 3D 전장 화면 방향 (그래픽 개편 시안)
 *
 * base  — 지금 화면
 * clean — 정돈: 실사 3D 를 살리되 아군·적·목표가 먼저 보이게 (땅 채도↓, 유닛↑, 팀 색 받침, 목표 빛기둥)
 * night — 야간 SF: 어둠 속에서 유닛·목표·포격만 빛난다
 * paint — 삽화: 먹선 윤곽 + 색 단순화로 그린 그림처럼
 *
 * 주소 끝에 ?look=clean 처럼 붙이면 그 방향으로 본다(이 기기에 기억). ?look=base 로 되돌린다.
 */
export type Look3D = 'base' | 'clean' | 'night' | 'paint';

export interface LookDef {
  label: string;
  /** 팀 색 (바닥 받침·빛기둥) */
  player: string; enemy: string;
  /** 바닥 받침: 채움·테두리 진하기, 테두리 굵기(지도 px) */
  ringFill: number; ringStroke: number; ringWidth: number;
  /** 유닛 크기 배율 */
  unitScale: number;
  /** 들판 잔돌을 남기는 비율, 바위 밝기 배율 */
  rocks: number; rockShade: number;
  /** 땅 채도(1=그대로), 땅 밝기 배율 */
  groundSat: number; groundBright: number;
  /** 조명: 노출·해·하늘빛 배율, 안개 색(null=지형 기본) */
  exposure: number; sun: number; hemi: number; env: number; fog: number | null; sunColor: number | null;
  /** 목표 지점 빛기둥 밝기 (0=없음) */
  beacons: number;
  /** 먹선 윤곽·색 단계(0=끔) */
  ink: number; posterize: number;
  /** 화면 전체 채도·대비 */
  sat: number; contrast: number;
}

export const LOOKS: Record<Look3D, LookDef> = {
  base: {
    label: '지금 화면', player: '#4fd1e8', enemy: '#ff6a4d',
    ringFill: 0.04, ringStroke: 0.26, ringWidth: 1.8, unitScale: 1, rocks: 1, rockShade: 1,
    groundSat: 1, groundBright: 1, exposure: 1, sun: 1, hemi: 1, env: 1, fog: null, sunColor: null,
    beacons: 0, ink: 0, posterize: 0, sat: 0.86, contrast: 1.08,
  },
  clean: {
    label: '정돈', player: '#3da5ff', enemy: '#ff7a2f',
    ringFill: 0.32, ringStroke: 0.95, ringWidth: 3.2, unitScale: 1.35, rocks: 0.35, rockShade: 0.72,
    groundSat: 0.45, groundBright: 0.82, exposure: 1, sun: 1.05, hemi: 1, env: 1, fog: null, sunColor: null,
    beacons: 1, ink: 0, posterize: 0, sat: 1.05, contrast: 1.1,
  },
  night: {
    label: '야간 SF', player: '#45d8ff', enemy: '#ff5a2a',
    ringFill: 0.38, ringStroke: 1, ringWidth: 3.2, unitScale: 1.35, rocks: 0.35, rockShade: 0.6,
    groundSat: 0.3, groundBright: 0.7, exposure: 0.85, sun: 0.85, hemi: 0.8, env: 0.6, fog: 0x101a2c, sunColor: 0xa9c2ff,
    beacons: 1.6, ink: 0, posterize: 0, sat: 1.1, contrast: 1.12,
  },
  paint: {
    label: '삽화', player: '#2f8cff', enemy: '#ff6a1f',
    ringFill: 0.3, ringStroke: 1, ringWidth: 3.6, unitScale: 1.35, rocks: 0.35, rockShade: 0.85,
    groundSat: 0.5, groundBright: 0.95, exposure: 1.05, sun: 1.1, hemi: 1.15, env: 1, fog: null, sunColor: null,
    beacons: 0.8, ink: 1, posterize: 0, sat: 1.2, contrast: 1.05,
  },
};

const KEY = 'astra-frontier.look';

export function saveLook(l: Look3D): void { try { localStorage.setItem(KEY, l); } catch { /* 저장소 막힘 */ } }

/** 주소의 ?look= 을 먼저 보고, 없으면 이 기기에 기억된 값 */
export function currentLook(): Look3D {
  try {
    const q = new URLSearchParams(location.search).get('look');
    if (q && q in LOOKS) { localStorage.setItem(KEY, q); return q as Look3D; }
    const s = localStorage.getItem(KEY);
    if (s && s in LOOKS) return s as Look3D;
  } catch { /* 저장소 막힘 */ }
  return 'base';
}
