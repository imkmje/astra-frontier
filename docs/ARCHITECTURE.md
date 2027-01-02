# 아스트라 개척 전선 — 아키텍처 메모 (v1.0 초안)

## 한 줄 요약
**데이터(`src/data`)는 "무엇"을, 엔진(`src/engine`)은 "어떻게"를 담당한다.**
엔진은 특정 사령관·미션 이름을 절대 모른다. `types.ts`의 계약만 안다.

## 계층

```
src/data/        순수 데이터 (로직 금지)
  commanders/    사령관 1명 = 파일 1개 (export default CommanderDef)
  missions/      미션 1개 = 파일 1개 (export default MissionDef)
  enemies/       적 병종 묶음 (export default UnitDef[])
  deputies/      (선택) 부관 전용 인물 (export default DeputyDef)
  upgrades.ts    전투 업그레이드 · 계정 궤도 연구 · 레벨 경험치 표
  registry.ts    작전 자동 수집(import.meta.glob) + 참조 검증
  roster.ts      사령관·병력·스킬 자동 수집 (작전을 쓰지 않는 곳이 가져온다)
src/engine/      types.ts(계약) · simulation · combat · renderer
src/store/       saveManager (saveVersion 마이그레이션, 내보내기/불러오기)
src/ui/          React 화면 (버튼·HUD). 캔버스 그리기는 engine/renderer 에 위임
```

## 새 콘텐츠 추가 절차

| 추가할 것 | 할 일 | 엔진 수정 |
|---|---|---|
| 새 사령관 | `src/data/commanders/xxx.ts` 파일 추가 | 없음 |
| 새 미션 | `src/data/missions/xxx.ts` 파일 추가 | 없음 |
| 새 적 병종 | `src/data/enemies/` 에 추가 | 없음 |
| 부관 전용 인물 | `src/data/deputies/xxx.ts` 추가 | 없음 |
| 기존 효과 조합으로 표현 못 하는 스킬 | `types.ts` 의 `Effect` 에 `kind` 추가 + 엔진 effectRunner 에 처리기 추가 | **있음 (의도된 확장점)** |

추가 후 앱을 실행하면 `validateRegistry()`가 ID 중복, 존재하지 않는 유닛/지점 참조,
레벨 표와 `unlockLevel` 불일치 등을 첫 화면에 보여 준다.

## 효과 시스템
스킬·패시브·레벨 보상·업그레이드·연구는 모두 두 가지 블록으로 표현한다.
- `StatModifier`: 스탯을 `(기본값 + Σadd) × Π(1+mul)` 으로 고친다. `filter`로 대상(태그/병종) 지정.
- `Effect`: 일회성 사건(범위 피해, 포격, 빔, 장판, 유닛 소환, 방벽, 버프, 회복, 자원 지급).

최종 스탯 계산 순서(1단계에서 구현): 병종 기본값 → 계정 연구 → 사령관 레벨 보상 → 주력 패시브
→ 부관 패시브 → 전투 업그레이드 → 일시 버프.

## 세이브
- `localStorage['astra-frontier.save']` 에 JSON 1개. 최상위에 `saveVersion`.
- 불러올 때 `migrations[n]` 을 차례로 적용해 최신 버전으로 올린 뒤, `reconcileSave` 로
  새로 추가된 사령관·삭제된 연구 노드를 정리한다.
- 더 새로운 버전의 세이브는 덮어쓰지 않고 거부한다(구버전 앱으로 열었을 때 데이터 보호).

## 1단계(최소 전투 루프) 계획
1. `engine/simulation.ts` — `createBattle(mission, loadout, save)` → `BattleState`,
   `step(state, dt)` 고정 시간 간격(1/30초) 업데이트. 배속은 한 프레임에 step 을 0/1/2회 돌리는 방식.
2. `engine/combat.ts` — 대상 찾기, 포탑 회전, 사격, 투사체, 피해(장갑·방어막) 계산.
3. `engine/renderer.ts` — 등고선/그리드 배경, 벡터 유닛, 궤적, 파티클, 피격 플래시, 화면 흔들림.
4. `ui/BattlefieldCanvas.tsx` — requestAnimationFrame + 포인터 이벤트(탭 = 선택/이동 명령, 드래그 = 카메라).
5. `ui/TopBar.tsx` — 자원, 목표, **다음 공세 방향·남은 시간**, 일시정지/1x/2x, 스킬 버튼.
6. `ui/CommandDock.tsx` — 생산 버튼(48px 이상), 생산 대기열.

1단계 범위: 미션 1(중계탑 탈환)만, 기본 병종 2종 + 스킬 1개, 웨이브·점령·승패 판정까지.

## 외전 「포르타 아스트라: 아레나」 (5.76, `src/arena/`)

`arena.html` 로 따로 여는 3대3 길 하나짜리 대전. 정사와 무관하고, 본편 저장에는 전적(`records.arena`, `store/arenaRecords.ts`·`arena/record.ts`)만 더한다.

- 본편의 그림 층(`Battle3D`)·소리·병력 모습만 빌려 쓴다. 본편의 `step()` 은 부르지 않는다. `createBattle()` 로 빈 상태를 만들고, 아레나 규칙이 `state.units·projectiles·effects` 를 직접 채운다.
- 체형은 기원을 따른다(`hero/index.ts` 의 `shape`·`habit`·`tall`): 천인은 크고 다리와 목이 길고 허리가 가늘다, 서리족은 목과 몸통이 굵다, 결정체는 가늘고 길다, 망령은 팔이 길고 땅을 스치듯 걷는다(`rise`·`poise`), 심층족은 목과 팔이 길고 등이 굽었다, 군체는 역삼각형에 팔이 크다, 태양족은 가슴을 편다. `kit.ts` 를 고치면 병사도 다시 굽는다(`scripts/models/bakeArenaTroops.mjs`)
- `pc.ts` 키보드·마우스 조작. 규칙에는 손대지 않고 `ArenaView` 의 `stick`·`aim`·`mouse`·`walkTo`·`prey` 를 채운다. 마우스를 쓰는 동안만 화면에 `.pc` 가 붙어 글쇠가 보인다
- `heroes.ts` 영웅 수치 · `map.ts` 전장 · `rules.ts` 피해·보상·스킬 · `ai.ts` 컴퓨터 영웅의 판단 · `sim.ts` 한 걸음 · `citadel.ts` 본진·포탑 모형(체력 단계별로 무너짐) · `view.ts` 카메라와 덧그림 · `ArenaApp.tsx` 화면.
- `moves.ts` 0.3.0 부터 들어온 영웅의 스킬과 이어지는 궁극기(`ArenaState.runs`). 원작 궁극기 그림은 `b.ultRuns` 에 피해 0 으로 넣어 그대로 빌려 쓰고, 끝나면 여기서 뺀다. 컴퓨터가 스킬을 언제 쓰는지는 `heroes.ts` 의 `use` 가 정한다.
- 맞은 티: `hurt()` 가 스킬에 맞은 때를 `UnitInfo.struck` 에 적으면(0.14초 뜸) 섬광·움찔함·소리가 거기서 나온다. 체력 칸의 잃은 몫은 화면(`view.ts` `loss`)이 따로 센다. 큰 알림은 `ArenaState.calls`, 쓰러진 까닭은 `HeroSt.woes` → `deathReport()`.
- `hero/home.ts` 영웅별 귀환 모션. `HOMES[unitId]` 에 자세(`act`)·몸이 뜨고 사라지는 정도(`body`)·둘레의 물건(`build`)을 적는다. 새 영웅을 넣으면 여기도 꼭 채운다(시험이 막는다). 규칙(5초·끊김)은 `rules.ts` 에 있고 여기는 그림만 맡는다.
- `practice.ts`·`DrillPanel.tsx` 연습 판. `createArena({practice:true})` 이면 `ArenaState.drill` 이 생기고, 적은 허수아비로 서고 병사·우리 편은 단추로 켠다. 본진이 무너지지 않아 끝나지 않고 전적에도 남지 않는다.
- `fog.ts` 전장의 안개 그림. 보이는지는 `rules.ts` `look()` 이 정하고, 여기는 같은 `SIGHT` 로 땅의 밝기만 잰다. `framePipe.ts` 의 `veil()` 이 화면을 합칠 때 깊이로 점마다 땅을 찾아 어둡게 한다(본편은 켜지 않는다).
- `audio.ts` 스킬·상황 소리. 규칙은 `cue()` 로 이름만 `ArenaState.cues` 에 적고 화면이 낸다. 새 스킬을 만들면 `SKILL_SOUND` 에도 한 줄 넣는다(시험이 빠진 것을 잡는다).
- `motions.ts` 영웅의 스킬·죽음 자세와 흐름. 자세는 `render3d/bodyMotion.ts` 가 이미 구운 공격 자세를 휘어(무릎은 두 마디로 풀어 발을 땅에 붙인다) 만들고, 자세 사이마다 이음 자세를 저절로 하나씩 더 굽는다. `bodyMotion.set` 은 아레나를 열 때만 켜지므로 본편 병력 그림은 그대로다. 켜져 있으면 공격 자세의 궤적 빛은 떼어 모든 자세의 구조를 같게 한다.
- `citadel.ts` 본진·포탑 모형(단계별로 무너짐), `scenery.ts` 옛길·등불·유적·별문·들꽃, `shapes.ts` 둘이 함께 쓰는 모양 도구(물레·갈비·상자, 재질별 합치기). 재질 사진은 `public/assets3d/arena/` (Poly Haven CC0: marble_01, stone_wall_05, metal_plate_02, medieval_blocks_05 를 512px 로 줄임).
- `hero/` 새 모형과 동작 (0.8.0). `rig.ts` 뼈대와 동작 38가지(`public/assets3d/arena/rig.bin`), `forge.ts`·`bits.ts`·`kit.ts` 갑옷을 깎는 도구, `paint.ts` 재질, `cloth.ts` 망토, `actor.ts` 동작 잇기(달릴 때 발을 디딘 자리에 붙인다), `physique.ts` 체형(다 지은 몸을 뼈마다 늘이고 버릇 자세를 얹는다. 키·비율은 `index.ts` 의 `tall`·`shape`·`habit`), 영웅마다 파일 하나, `index.ts` 명단. `showcase.ts` 는 영웅 고르기 무대.
- `hero/soldiers.ts` 병사 설계 → `scripts/models/bakeArenaTroops.mjs` 로 가볍게 줄여 `troops.bin` 에 굽는다 (**설계를 고치면 다시 구워야 한다**). `troops.ts` 가 동작을 표로 구워 같은 병사를 한 번에 그린다. `beasts.ts` 는 여섯 다리 괴수. `troupe.ts` 가 본편 그림 층의 `bodyMotion` 갈고리에 이들을 끼운다. 본편은 갈고리가 비어 있어 그대로다.
- `classes.ts` 병과 여섯과 고유한 힘의 숫자·설명(0.9.0). 규칙은 `rules.ts` 의 `hurt`·`tend`·`classOn`.
- `born.ts` 원작에 몸이 없던 지휘형 사령관(스카디·세실리아·토니카·우르샤·발키리, 0.11.0 의 포르낙스·그리다·크쉬르·카논·오르)의 병력 정의. 아레나에서만 불러와 본편 목록에는 더해지지 않는다. `props.ts` 스킬이 잠깐 세우는 촉수·강하 포드·궤도 광선(그림만, 규칙은 `moves.ts` 의 `prop()`).
- `hero/face.ts` 사람 얼굴. 자료 `faceData.ts` 는 `scripts/arena/face.py` 가 MakeHuman 기본 몸(hm08)과 모양 조절 자료(CC0 1.0, Data Collection AB·Joel Palmius·Jonas Hauquier, PyPI `anny` 0.6.2 묶음에서 꺼냄)를 섞어 만든다. 나이·광대·턱은 그 파일의 `MIX` 에서 고친다.
- `hero/mold.ts` 얼굴 거푸집. 같은 자료에서 `scripts/arena/facemold.py` 가 뽑은 조절 자료(`faceMold.ts`)를 영웅마다 `mold({ old: 0.4, 'cheek-bones-incr': 0.5 }, { brow, lip })` 처럼 섞어 서로 다른 얼굴을 빚는다. 머리통과 목은 `faceData.ts` 를 따르므로 머리카락과 깃은 그대로 맞는다. 새 조절을 쓰면 `facemold.py` 를 다시 돌린다 (쓰는 것만 담긴다). 이르마·모스·도르·케흐트와 투구 쓴 영웅은 예전 길(`faceData.ts` 를 `carve` 로 고침)을 쓴다.
- `rules.ts` 의 `flood()` 균열 범람: 20분부터 양쪽 맨 앞 건물이 같은 빠르기로 타서 판이 24분 안에 끝난다.
- `items.ts` 아이템 · `grass.ts` 풀숲 모형 · `version.ts` 아레나만의 판 번호와 업데이트 기록(본편 번호와 따로 센다).
- 시야: `look()` 이 0.1초마다 편마다 보이는 상대 uid 를 `vis` 에 적는다. 노리기(`seen`)·컴퓨터 판단·그리기가 모두 이것을 본다. 괴수는 엔진에 중립 편이 없어 `side: 'enemy'` 로 두되 `kind: 'beast'` 로 가려낸다(`living` 은 빼고 `preyOf` 는 넣는다).
- 주소에 `?auto` 를 붙이면 내 영웅도 컴퓨터가 움직인다(시험용).
