/** 전투 화면에 쓰는 코드(모형 포함)는 고르기 화면이 뜬 뒤에 따로 받는다. early: 전투에 쓸 파일도 함께 미리 받는다 */
export const fetchField = (early = false) => { if (early) void Promise.all([import('./hero/rig').then((m) => m.loadRig()), import('./hero/troops').then((m) => m.loadTroops()), import('../render3d/battle3d')]).catch(() => { /* 전투에 들어갈 때 다시 받는다 */ }); return import('./view'); };
/** 작전에 딸린 것 말고 아레나가 더 쓰는 그림과 몸 자료 */
export const FIELD_FILES = ['humans/ual.bin', ...['brick', 'iron', 'marble', 'road'].flatMap((k) => [`arena/${k}_d.webp`, `arena/${k}_n.webp`])];
/** 원작의 보행 기계·비행 기체 모델은 아레나에 서지 않으므로 받지 않는다 (Battle3D.create 의 old 와 짝) */
export const OLD_MODELS = /\/(mechs|ships)\//;
