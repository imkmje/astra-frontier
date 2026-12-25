import * as THREE from 'three';

const Z = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
/**
 * 해는 카메라가 보는 곳을 따라다닌다. 그림자 지도의 칸이 땅 위로 조금씩 미끄러지면 가만히 있는 나무와 건물의 그림자 가장자리까지 자글자글 떨리므로,
 * 해가 보는 자리를 그림자 지도의 칸(cell, m)에 딱 맞춰 옮긴다. dir: 땅에서 해 쪽으로
 */
export function snapSun(at: THREE.Vector3, dir: THREE.Vector3, cell: number): THREE.Vector3 {
  Z.copy(dir).normalize(); X.crossVectors(UP, Z).normalize(); Y.crossVectors(Z, X); const a = at.dot(X), b = at.dot(Y);
  return at.addScaledVector(X, Math.round(a / cell) * cell - a).addScaledVector(Y, Math.round(b / cell) * cell - b);
}
