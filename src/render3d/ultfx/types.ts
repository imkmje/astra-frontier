/**
 * 5.26 사령관별 궁극기·고유 장치 입체 연출 묶음의 공통 틀.
 * 연출은 그림만 그린다: 피해·때·과녁은 엔진(state) 그대로 읽는다. state 를 바꾸지 않는다.
 * battle3d 가 매 프레임 update 를 부른다 (NO_VFX 면 부르지 않는다). 할 일이 없으면 곧장 돌아가야 한다.
 */
import type * as THREE from 'three';
import type { BattleState } from '../../engine/types';
import type { Ground } from '../skillVfx';

export interface VfxCtx {
  /** 땅 높이(m). x, z 는 장면 좌표(m) = 엔진 px × S */
  ground: Ground;
  camera: THREE.Camera;
  /** 화면 시간(초, 멈춤에도 흐른다). 전투 시간은 state.time */
  realTime: number;
  /** 무거운 연출을 써도 되는가 (그래픽 품질 '높음') */
  heavy: boolean;
  /** 병력 머리 높이(m) */
  topOf: (u: BattleState['units'][number]) => number;
}

export interface UltVfx {
  readonly group: THREE.Object3D;
  /** 이번 그림에 더할 화면 흔들림 (0~1). battle3d 가 가져가며 0 으로 비운다 */
  kick: number;
  update(state: BattleState, ctx: VfxCtx): void;
  dispose(): void;
}
