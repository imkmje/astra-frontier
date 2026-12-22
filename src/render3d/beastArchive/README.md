# 보관: 네발짐승 모델 (5.62~5.65)

지구 동물을 닮아 군체 병력에서는 빼기로 한 모양. 나중에 야생 동물·탈것·새 세력 등에 쓰려고 남겨 둔다. 게임은 이 폴더를 읽지 않는다.

- `kshir.ts` 뿔 달린 사냥짐승 4종 (KSHIR_BEASTS)
- `silla_units.ts` 실을 걸친 영양·활대 짐승·숫양·큰 사슴
- `foe_hive.ts` 결정 돋은 짐승 6종, 마른 검푸른 짐승 4종, 해파리
- `symbiote_beasts.ts` 멧돼지·영양·들소·표범·도마뱀·거북·거수·갈기 짐승 등
- `ursha_sea.ts` 우르샤의 옛 문어·오징어·아귀·눈알 (URSHA_SEA)

뼈대는 `../beastKit.ts` 를 함께 쓴다. beastKit 은 지우거나 모양을 바꾸지 말 것.
다시 쓰려면 파일을 `../models/` 로 옮기고 병종 id 를 바꾼 뒤 `knightModel.ts`(BEAST_UNITS·KNIGHT_STRIDE)와 `attackMotion.ts` 에 등록한다.
미리 보기: `docs/beast-archive/`
