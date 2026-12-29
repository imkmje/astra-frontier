# 출처·사용 허가 기록 (CREDITS)

게임에 들어간 외부 자료와 그 사용 허가(라이선스)를 적는다. 새 자료를 넣으면 이 파일에 먼저 적는다.

## 프로그램 부품
| 이름 | 쓰는 곳 | 사용 허가 | 출처 |
|---|---|---|---|
| React | 화면 전체 | MIT | https://react.dev |
| PixiJS 8 | 전장 빛 층(0.13.0~) | MIT | https://pixijs.com · npm `pixi.js` |
| Vite | 빌드 | MIT | https://vite.dev |
| Vitest | 자동 점검 | MIT | https://vitest.dev |
| three.js | 3D 전장 (2.3.0~, 시안 포함) | MIT | https://threejs.org · npm `three` |
| Pretendard | 게임 전체 글꼴(2.1.0~) | SIL Open Font License 1.1 | https://github.com/orioncactus/pretendard · npm `pretendard` |
| Hahmlet (함렡) 800 | 아레나의 제목 글꼴. 아레나에 나오는 글자만 추림 (`scripts/arena/titlefont.py`) | SIL Open Font License 1.1 | https://github.com/hyper-type/hahmlet · npm `@fontsource/hahmlet` |

## 그림·소리
- 0.13.0 기준 외부 그림·소리 파일은 **없다**. 유닛·지형·빛 번짐·그을음은 모두 게임 코드가 직접 그린다.
  가져오게 되면 CC0(누구나 자유 사용) 자료를 우선 쓰고, 파일마다 이름·만든 이·사용 허가·주소를 아래 표에 적는다.

| 파일 | 만든 이 | 사용 허가 | 주소 |
|---|---|---|---|
| tex/dry_ground_rocks, aerial_rocks_02, gravelly_sand, burned_ground_01 (지형 재질) | Poly Haven | CC0 | https://polyhaven.com/textures |
| tex/snow_02, snow_03, snow_field_aerial, gray_rocks, forest_leaves_02, mossy_rock, brown_mud_leaves_01, leafy_grass, ground_grey, red_mud_stones, moon_01, moon_dusted_01, moon_meteor_01 (얼음·밀림·화산·결정 평원 지형 재질, 1k 를 다시 압축) | Poly Haven | CC0 | https://polyhaven.com/textures |
| tex/mud_cracked_dry_03, rock_boulder_dry, aerial_sand, dry_mud_field_001, rocky_terrain_02, rock_ground, aerial_grass_rock, gravel_road, red_laterite_soil_stones, sandstone_cracks, red_dirt_mud_01, brown_mud_rocks_01, dark_rock, dark_rock_02, rocky_trail (마른 호수·초원·붉은 협곡·검은 바위 협곡 지형 재질, 1k 를 다시 압축) | Poly Haven | CC0 | https://polyhaven.com/textures |
| tex/concrete_pavers_02, floor_pavement (하늘문 회랑·거울 도시 돌바닥, 1k 를 다시 압축) | Poly Haven | CC0 | https://polyhaven.com/textures |
| tex/large_floor_tiles_02 (회랑 깊은 곳 돌바닥, 1k 를 다시 압축) | Poly Haven | CC0 | https://polyhaven.com/textures |
| tex/mud_cracked_dry_riverbed_002 (검은 유리 벌판 바닥, 1k 를 다시 압축) | Poly Haven | CC0 | https://polyhaven.com/textures |
| hdri/horn-koppe_snow, mossy_forest, kiara_9_dusk, industrial_sunset_02, kloofendal_misty_morning, mpumalanga_veld (지도별 하늘 빛, 1k) | Poly Haven | CC0 | https://polyhaven.com/hdris |
| mechs/leela, mike, george (보행 기계 모델·동작, 'Animated Mech Pack' Flat Colors glTF) | Quaternius | CC0 | https://quaternius.com/packs/animatedmech.html |
| humans/ual.bin (영웅 사람형 몸·동작: 'Universal Animation Library' 1·2 의 마네킹 몸을 줄이고 필요한 자세만 구움, scripts/models/bakeHumans.mjs) | Quaternius | CC0 | https://quaternius.com/packs/universalanimationlibrary.html |
| arena/rig.bin, troops.bin (아레나 영웅·병사의 뼈대와 동작 38가지: 'Universal Animation Library' 1·2. 갑옷·무기 모양은 직접 만듦, scripts/models/bakeArenaTroops.mjs) | Quaternius | CC0 | https://quaternius.com/packs/universalanimationlibrary.html |
| hdri/dry_cracked_lake_1k.hdr (하늘 빛) | Poly Haven | CC0 | https://polyhaven.com/a/dry_cracked_lake |
| audio/menu_theme.mp3 (메뉴 배경음 「Eclipse Legion」, 112kbps 로 다시 압축·앞뒤 부드럽게) | Vitalezzz | CC0 | https://opengameart.org/content/eclipse-legion |
| audio/battle_1.mp3 (전투 배경음 「The Final Frontier」, 96kbps·소리 크기 맞춤) | Vitalezzz | CC0 | https://opengameart.org/content/the-final-frontier |
| audio/battle_2.mp3 (전투 배경음 「Corrupted Minds」, 96kbps·소리 크기 맞춤) | Vitalezzz | CC0 | https://opengameart.org/content/corrupted-minds |
| audio/sfx/shot*, boom*, death*, baseHit*, slash*, duel*, thrust*, suitShift* (총성·폭발·쓰러짐 38개, 잘라 내고 크기 맞춤) | Freesound 의 tradeachest, dimapain, Julien_Matthey, Isaac200000, GammaGool, AudioPapkin, its-slava, lezaarth, mrspivey, User391915396, Jarusca, gracenew, jorgerosa, qubodup, cabled_mess, Jean_Filho, V-ktor · Black Lodge Games 「50 Free SciFi SFX」 · Kenney 「Sci-fi Sounds」 · Hugging Face 효과음 모음 | CC0 | 파일별 제목은 `src/audio/sfx.ts` 맨 위 |
| audio/sfx/hit*, lay*, swing*, toss*, flame*, drum*, die*, shotSniper*·shotCannon*·shotBow*·shotShard*·shotSpit* (맞는 소리·휘두르기·발사·쓰러짐 등 85개, 5.57.0~. 잘라 내고 높이·크기 맞춤) | rubberduck 「100 CC0 metal and wood SFX」「75 CC0 breaking / falling / hit sfx」「80 CC0 RPG SFX」「100 CC0 SFX」「100 CC0 SFX #2」「60 CC0 Sci-Fi SFX」「80 CC0 creture SFX #2」「25 CC0 bang / firework SFX」 · qubodup 「37 hits/punches」 · wyzowl 「SFX Kit」(Hugging Face) · StarNinjas 「20 Sword Sound Effects」 | CC0 | https://opengameart.org (파일별 원본 이름과 주소는 `scripts/audio/build_hits.py` 표) |
| audio/sfx/feel*, hitPlate*, ricochet*, tone*, slam*, leap*, ready*, upgrade*, capture*, warn*, wave*, skill*, ult*, jingle*, ui* (때리는 느낌·장갑판·튕기는 탄·세력 색·메치기·도약·알림·단추 78개, 5.77.0. 아래 녹음에 계산으로 만든 소리를 겹침. ricochet·tone 은 전부 계산으로 만듦) | StarNinjas 「10 Impact/Shield Blocks」 · qubodup 「Impact」 · wyzowl 「SFX Kit」(Hugging Face) · Faxcorp 「Electricity game sound pack」 · HC 「Mech stomp / step sound」 · aquinn 「Light sabre sounds」 · themightyglider 「Electric Buzz」 · CleytonKauffman 「SFX Circuit Breaker」 · flreey 「SFXMint CC0 Sound Effects」(Hugging Face) | CC0 | 파일별 재료와 주소는 `scripts/audio/build_impacts.py` |
| models/namaqualand_boulder_02, rock_09, concrete_road_barrier, old_military_crate, dead_tree_trunk | Poly Haven | CC0 | https://polyhaven.com/models |

- 3.0 시안부터 `public/assets3d/` 에 위 파일을 둔다. 재질 사진은 용량을 줄이려고 1024·512 크기로 다시 저장했다.
- 유닛·건물·생물·효과는 여전히 코드로 만든다.

### 사령관 초상화 (2.0.4~)
| 파일 | 만든 방법 | 비고 |
|---|---|---|
| public/portraits/ironclad, valkyrie07, logan, seraph, morgan, selin, arche, orr, nox, echo, magna (.webp) | Canva AI 그림 생성(Magic Media) | 실존 인물을 지정하지 않은 가상 인물. 생성 원본 1024×1280 을 400×500 으로 줄여 저장 |
| public/portraits/veil, grit, helia, rien, dp_hana, dp_rook, dp_vex (.webp) | Canva AI 그림 생성(Magic Media) | 3.36.5. 가상 인물. Canva 미리보기 480×600 을 400×500 으로 줄여 저장 |

- Canva 이용 약관상 AI 생성물은 만든 사람이 쓸 수 있으나, 약관은 바뀔 수 있으니 상업 판매 전에 다시 확인한다.
