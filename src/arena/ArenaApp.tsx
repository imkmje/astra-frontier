import { josa } from '../engine/josa';
import type { ArenaLog } from '../engine/types';
import { Badge, Gain, HeroTasks, MasteryBar } from './Honors';
import { Count, Pop, Show } from './motion';
import { LogMark, Records } from './Records';
import { SyncRow } from './SyncBox';
import { BoardHint, BoardTap, ScoreBoard } from './ScoreBoard';
import { CHALLENGES, doneIds, masteryOf, type Mastery } from './mastery';
import { useCallback, useEffect, useReducer, useRef, useState, type CSSProperties, type PointerEvent as PE, type ReactNode } from 'react';
import { sfx } from '../audio/sfx';
import { canUse3D } from '../store/gfx';
import { SkillIcon } from '../ui/SkillIcon';
import { CLASSES, CLASS_KEYS } from './classes';
import { prefetchBattle } from '../render3d/prefetch';
import { HEROES, HERO_KEYS, MAX_LEVEL, UNLOCK, type HeroKey } from './heroes';
import { useHint } from './hint';
import { LOW, buyable, lastBlow, lastFoe, lowGlow } from './mystate';
import { FOE_TIPS } from './foetips';
import { AIM_WORD, FoeBook, HeroCard, HeroPowers, Mark } from './HeroCard';
import { passiveOf } from './passive';
import { PassiveIcon, PassiveSlot } from './PassiveBits';
import { readFavs, recentHeroes, shownHeroes, toggleFav, writeFavs, type RosterView } from './roster';
import { skywayMark, skywayMini } from './skywayui';
import { mirrorsMark, mirrorsMini } from './mirrorsui';
import { ARENA_MISSION, BUSHES, CAMPS, HAVEN_POS, MAP, MAPS, MAP_H, MAP_IDS, drillMap, MAP_W, laneY, type MapId } from './map';
import { SLOTS, itemById } from './items';
import { KEY_HELP, SKILL_KEYS, mouseAim, setMouseAim, usePc, usePcPlay } from './pc';
import { ARENA_CHANGELOG, ARENA_VERSION } from './version';
import { BROOD, HUSK } from './brood';
import { FEAR, FLESH, FRENZY, GRIEF, MUTATE, RAY, VOW, skillNow } from './dread';
import { BURN, CHILL, LEVELER, RIME } from './elements';
import { ACID, BEHIND, CLOSE, CREEPING, HIVE, HOLD, SCAN } from './hatch';
import { DOME, EVADE, FIRM, OVER, RING, gateOpen } from './outpost';
import { BLIGHT, SCRAP, SOUL } from './relic';
import { BEAT, LEDGER, SANCTUM } from './tide';
import { DOUBLE, ECHO, SUPPLY, WATCH, canSwap, doubleOf } from './orbit';
import { BOUNTY, FACES, FIST, MASK, RINGS, VERVE, canRecall, nextFace, planted } from './rove';
import { STATIC, WIND } from './gust';
import { SPOIL, THRUST } from './hunt';
import { Spoils } from './Spoils';
import { Crossing } from './Crossing';
import { LINE, RING as WALL, STONE } from './bound';
import { DuskBar } from './DuskBar';
import { GLOW, WRAP } from './dusk';
import { ORIGINAL_MARK, originalOf } from './originals';
import { CHIME, DIAL, FLOCK, LIT, MAIL, NOTE, POINT, canPoint, dialOf } from './errand';
import { ATTEN, AWARD, DYE, MERIT, NAME, RANK } from './muster';
import { FACE, FALLING, HAND, PLAY, SIGN, STAKE, STAR, starsOf } from './fate';
import { HandStrip } from './HandStrip';
import { DREAM, SLEEP, VENT, blowNext, canBlow } from './vigil';
import { LIFT, STEPS, WEIGHT, canThrow, liftOf } from './trek';
import { DARK, STILL } from './ground';
import { cdOf, killsOf, deathReport, heroHp, BEASTS, FORGE, LEVELS, PROOF, RECALL, atFountain, bodyOf, canShop, classOn, kindOf, seen, skillOpen, xpNeed, isLevel, type ArenaState, type HeroSt, type Level } from './rules';
import { BEYOND, LAYER, MARCH, REFUGE, SIEGE, sieged } from './phase';
import { coachOn, homeWise } from './coach';
import { GRADE_NOTE, GradeMarks, BuySetting, CoachSetting, GradeSetting, GrowTable, Pips, buyAuto, gradeAuto } from './GradeBits';
import { growWords } from './gradeinfo';
import { RULES, RULE_KEYS, type RuleKey } from './modes';
import { ANY, Setup, WAYS, drawMap, type MapPick, type Way } from './Setup';
import { createArena, towersLeft } from './sim';
import { SIGNALS, SIGNAL_CD, SIGNAL_KEYS, signal } from './signals';
import type { ArenaView } from './view';
import { SIGHTS, savedSight, type Sight } from './sight';
import { arenaTally } from '../store/arenaRecords';
import { FACE_X } from './faces';
import { DrillPanel, Sure } from './DrillPanel';
import { Finale } from './Finale';
import { UltCut } from './UltCut';
import { useTwoHands } from './touch';
import { SOON, castBlock, overNix } from './castwhy';
import { Shop } from './Shop';
import { CRAWL } from './gatecrawl';
import { sortWords } from './wordorder';
import { setUltCut, ultCut } from './ultcut';
import { Guide, guideOn, setGuide } from './guide';
import { GuideCard } from './GuideCard';
import { GfxSetting } from './GfxSetting';
import { useCalm } from './calm';
import { DiaryCopy } from './DiaryCopy';
import { diaryText } from './diarytext';
import { ReviewView } from './ReviewView';
import { readArenaLogs, syncArena } from './record';
import { Keeper, dropRun, findRun, openRun } from './resume';
import { ResumeCard } from './ResumeCard';
import { bust, face } from './pics';
import { CHIEF, GATES, ZONE_R } from './gate';
import { quitRun } from './gatekeep';
import { daySeed, enter, loadRun, mineIs, newRun, planNow, saveRun, startOf, today, type GateRun } from './gates';
import { Boons, GateBar, GateCard, GateEnd, GateRoom } from './GateRoom';

/** 전투 화면에 쓰는 코드(모형 포함)는 고르기 화면이 뜬 뒤에 따로 받는다. early: 전투에 쓸 파일도 함께 미리 받는다 */
const fetchField = (early = false) => { if (early) void Promise.all([import('./hero/rig').then((m) => m.loadRig()), import('./hero/troops').then((m) => m.loadTroops()), import('../render3d/battle3d')]).catch(() => { /* 전투에 들어갈 때 다시 받는다 */ }); return import('./view'); };
/** 작전에 딸린 것 말고 아레나가 더 쓰는 그림과 몸 자료 */
const FIELD_FILES = ['humans/ual.bin', ...['brick', 'iron', 'marble', 'road'].flatMap((k) => [`arena/${k}_d.webp`, `arena/${k}_n.webp`])];
/** 원작의 보행 기계·비행 기체 모델은 아레나에 서지 않으므로 받지 않는다 (Battle3D.create 의 old 와 짝) */
const OLD_MODELS = /\/(mechs|ships)\//;
const vars = (o: Record<string, string>) => o as CSSProperties;
const ICON = 86;
const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const pct = (n: number): string => `${Math.round(n * 1000) / 10}%`;

/** 컴퓨터 조작: 스킬 글쇠가 어떻게 나가는지 (설정 「마우스로 겨누기」에 따라 다르다) */
const aimNote = (on: boolean): string => on
  ? '스킬 글쇠를 짧게 톡 누르면 알아서 적 영웅부터 노리고, 누른 채 마우스로 겨눈 뒤 떼면 그 자리로 나갑니다.'
  : '스킬 글쇠를 누르면 알아서 적 영웅부터 노립니다. 설정에서 「마우스로 겨누기」를 켜면 누른 채 마우스로 겨눌 수 있습니다.';
function CutSwitch() {
  const [on, set] = useState(ultCut);
  return <button role="switch" aria-checked={on} className="ar-switch" onClick={() => { sfx.ui('select'); setUltCut(!on); set(!on); }}><span><b>궁극기 컷신</b><small>{on ? '궁극기를 쓰면 초상과 이름이 화면을 가로지르고, 전장이 잠깐 느려집니다.' : '컷신과 느린 화면 없이 위쪽 알림으로만 보여 줍니다.'}</small></span><i /></button>;
}
function GuideSwitch({ played }: { played: number }) {
  const [on, set] = useState(() => guideOn(played));
  return <button role="switch" aria-checked={on} className="ar-switch" onClick={() => { sfx.ui('select'); setGuide(!on); set(!on); }}><span><b>첫판 안내</b><small>{on ? '판을 시작하면 할 일을 하나씩 짚어 줍니다. 다 해 보면 저절로 꺼집니다.' : '안내 없이 바로 시작합니다.'}</small></span><i /></button>;
}
function AimSwitch({ on, set }: { on: boolean; set: (v: boolean) => void }) {
  return <button role="switch" aria-checked={on} className="ar-switch" onClick={() => { sfx.ui('select'); setMouseAim(!on); set(!on); }}><span><b>스킬을 마우스로 겨누기</b><small>{on ? '짧게 톡 누르면 알아서 노리고, 누른 채 마우스로 겨눈 뒤 떼면 그 자리로 나갑니다.' : 'Q, W, E, R을 누르면 언제나 알아서 적 영웅부터 노립니다.'}</small></span><i /></button>;
}

/** 전장 이름표에 뜨는 글자의 뜻. 숫자는 규칙에서 가져온다 */
const WORDS: Array<[string, string]> = [
  ['금빛 테', '체력 칸에 금빛 테가 뜬 적 병사는 평타 한 대면 쓰러집니다. 내가 쓰러뜨려야 골드를 다 받습니다.'],
  ['묶임', '잠깐 움직이지도, 공격하지도, 스킬을 쓰지도 못합니다. 스킬 설명에 「기절」이나 「어지럽다」고 적힌 것도 이름표에는 「묶임」으로 뜹니다.'],
  ['발 묶임', '걷거나 뛰어들지 못합니다. 닿는 적을 공격하고 다른 스킬을 쓰는 것은 됩니다.'],
  ['공포', '소리에서 달아납니다. 뜻대로 움직이지도, 공격하지도, 스킬을 쓰지도 못합니다.'],
  ['겁먹음', `공포에서 막 벗어났습니다. ${FEAR.cow}초 동안 오연에게 ${pct(GRIEF)} 더 다칩니다.`],
  ['냉기 1~4', `한 겹마다 ${pct(CHILL.slow)} 느려집니다. ${CHILL.max}겹이 되면 ${CHILL.freeze}초 동안 얼어붙습니다. ${CHILL.keep}초 동안 새로 쌓이지 않으면 사라집니다.`],
  ['얼어붙음', `얼음에 갇혀 움직이지도, 공격하지도, 스킬을 쓰지도 못합니다. 녹은 뒤 ${CHILL.rest}초 동안은 냉기가 쌓여도 다시 얼지 않습니다.`],
  [`화상 1~${BURN.max}`, `한 겹마다 1초에 이그나 공격력의 ${pct(BURN.atk)}만큼 탑니다. ${BURN.keep}초 동안 새로 쌓이지 않으면 꺼집니다.`],
  ['약점', `공평한 판에 맞았습니다. ${LEVELER.sec}초 동안 받는 피해가 ${pct(LEVELER.taken)} 늘어납니다.`],
  ['접시', '아우레아의 왼쪽 접시와 오른쪽 접시에 쌓인 무게입니다. 100이면 가득 찼습니다.'],
  ['철벽 진형', `로건이 평타를 맞힐 때마다 한 겹씩 ${FIRM.max}겹까지 쌓입니다. 한 겹마다 반경 ${FIRM.r} 안의 우리 영웅이 받는 피해가 ${pct(FIRM.taken)} 줄어듭니다. ${FIRM.sec}초 동안 평타를 맞히지 못하면 풀립니다.`],
  ['방벽 안', `로건의 방벽이나 성벽 안에 있습니다. 받는 피해가 방벽은 ${pct(DOME.taken)}, 성벽은 ${pct(RING.taken)} 줄고, 적 영웅과 병사가 밖에서 쏜 평타를 막습니다.`],
  ['과부하', `모르간이 ${OVER.sec}초 동안 공격을 빠르게 했습니다. 공격 속도가 ${pct(OVER.aspd)} 빨라집니다.`],
  ['위상 회피', `적 영웅의 다음 평타 한 번이 베일을 빗나갑니다. 빗나가면 ${EVADE}초 뒤에 다시 채워집니다.`],
  ['도발', `마르타에게 붙들렸습니다. ${CLOSE.taunt}초 동안 스킬을 쓰지 못하고 마르타에게 다가가 마르타만 공격합니다.`],
  ['내 뒤로', `마르타의 등 뒤 ${BEHIND.r} 안에 있습니다. 받는 피해가 ${pct(BEHIND.taken)} 줄어듭니다.`],
  ['버팀', `마르타의 「열하루째」 안에 있습니다. ${HOLD.sec}초 동안 아무리 맞아도 체력이 1 아래로 내려가지 않습니다. 루엔의 이름 옆에 떴을 때는 뜻이 다릅니다. ${STILL.sec}초 넘게 제자리에 서 있어 받는 피해가 ${pct(STILL.taken)} 줄어든 상태입니다.`],
  ['분석됨', `볼코바에게 분석당했습니다. ${SCAN.sec}초 동안 받는 피해가 ${pct(SCAN.taken)} 늘고, 숨거나 멀어져도 적에게 보입니다.`],
  ['부식', `아르케의 산성 비에 맞았습니다. ${ACID.sec}초 동안 방어력이 ${pct(ACID.armor)} 깎입니다.`],
  ['점막', `아르케의 둥지 둘레에 퍼진 살아 있는 막입니다. 그 위에서 아르케와 우리 영웅은 ${pct(CREEPING.speed)} 빨리 걷고, 아르케는 체력을 되찾습니다.`],
  ['군체 의식', `아르케와 새끼, 모체의 공격이 ${HIVE.sec}초 동안 ${pct(HIVE.aspd)} 빨라지고 받는 피해가 ${pct(HIVE.taken)} 줄어듭니다.`],
  [`잠식 1~${BLIGHT.max}`, `에반에게 맞아 몸에 결정이 돋았습니다. ${BLIGHT.max}겹이면 받는 피해가 ${pct(BLIGHT.taken)} 늘어납니다. 에반에게 ${BLIGHT.sec}초 동안 다시 맞지 않으면 모두 사라집니다.`],
  [`넋 1~${SOUL.max}`, `에코가 모은 넋의 수입니다. 하나마다 스킬 피해가 ${pct(SOUL.dmg)} 늘고, 「망령 일으키기」에 쓰면 줄어듭니다. 쓰러지면 모두 잃습니다.`],
  [`고철 1~${SCRAP.max}`, `그리트가 땅에서 주운 고철을 덧댄 수입니다. 하나마다 방어력이 ${SCRAP.armor} 오르고, ${SCRAP.sec}초 동안 새로 줍지 않으면 모두 떨어져 나갑니다.`],
  ['성소 안', `린네아의 얼음 성소 안에 있습니다. 우리 영웅은 받는 피해가 ${pct(SANCTUM.taken)} 줄고 1초마다 최대 체력의 ${pct(SANCTUM.heal)}를 되찾습니다.`],
  ['물살', `마렌의 다음 평타 한 번이 피해를 ${pct(BEAT.dmg)} 더 주고 적을 ${BEAT.push}만큼 밀어냅니다.`],
  [`쇳조각 1~${LEDGER.max}`, `마그나의 몸에 붙은 쇳조각의 수입니다. 하나마다 받는 피해가 ${pct(LEDGER.taken)} 줄어들고, 쓰러지면 모두 잃습니다.`],
  [`메아리 1~${ECHO.max}`, `리엔에게 맞아 몸에 메아리가 남았습니다. ${ECHO.max}겹이 되면 리엔의 평타가 ${ECHO.late}초 뒤 한 번 더 울려 피해를 ${pct(ECHO.dmg)} 더 줍니다. ${ECHO.sec}초 동안 다시 쌓이지 않으면 모두 사라집니다.`],
  ['분신', `리엔이 남긴 반투명한 몸입니다. 때릴 수 없고 길을 막지도 않습니다. ${DOUBLE.sec}초 동안 리엔의 평타를 따라 하며, 리엔이 한 번 자리를 바꿀 수 있습니다.`],
  ['수리 드론', `아스테르의 함선이 내려보냅니다. 드론 밑의 우리 영웅은 1초마다 최대 체력의 ${pct(SUPPLY.heal)}를 되찾고 받는 피해가 ${pct(SUPPLY.taken)} 줄어듭니다.`],
  ['궤도 관측', `아스테르의 평타가 ${WATCH.every}번 맞을 때마다 함선이 그 자리에 작은 포탄을 하나 떨어뜨립니다.`],
  ['수배', `카야가 노리는 영웅입니다. 카야가 쓰러뜨리면 ${BOUNTY.kill}골드, 도우면 ${BOUNTY.help}골드를 더 받고, 수배는 다음 적에게 옮겨 갑니다.`],
  ['연막', `카야가 구르며 남긴 연기 속에 있습니다. 사거리가 ${pct(DARK.range)} 줄어듭니다.`],
  ['붉은 탈', `무영이 쓴 탈입니다. 반경 ${MASK.r} 안의 우리 영웅은 공격력이 ${pct(MASK.atk)} 오릅니다.`],
  ['검은 탈', `무영이 쓴 탈입니다. 반경 ${MASK.r} 안의 우리 영웅은 받는 피해가 ${pct(MASK.taken)} 줄어듭니다.`],
  ['흰 탈', `무영이 쓴 탈입니다. 반경 ${MASK.r} 안의 우리 영웅은 1초마다 최대 체력의 ${pct(MASK.heal)}를 되찾습니다.`],
  [`신명 1~${VERVE.max}`, `무영이 탈을 바꿀 때마다 쌓입니다. 한 겹마다 공격 속도가 ${pct(VERVE.aspd)}, 걸음이 ${pct(VERVE.speed)} 빨라지고, ${VERVE.sec}초 동안 탈을 바꾸지 않으면 모두 식습니다.`],
  ['맨주먹', `시구르가 도끼를 던져 손이 비었습니다. 공격력이 ${pct(FIST.atk)} 줄고 걸음이 ${pct(FIST.speed)} 빨라집니다.`],
  [`걸음 1~${STEPS.max}`, `비아토르가 ${STEPS.per}만큼 걸을 때마다 하나씩 늘어납니다. 하나마다 공격력이 ${pct(STEPS.atk)} 오르고 받는 피해가 ${pct(STEPS.taken)} 줄어듭니다. ${STEPS.keep}초 동안 걷지 않으면 하나씩 사라집니다.`],
  ['떠오름', `나디르가 공중에 띄웠습니다. 움직이지도 공격하지도 못합니다. 나디르가 다시 쓰면 ${LIFT.far} 안의 고른 자리로 던져집니다.`],
  ['남은 무게', `나디르가 띄웠다 떨어뜨린 적입니다. ${WEIGHT.sec}초 동안 ${pct(WEIGHT.slow)} 느려지고 받는 피해가 ${pct(WEIGHT.taken)} 늘어납니다.`],
  ['화구', `벨켄이 연 화구에 찬 압력입니다. ${VENT.fill}초에 걸쳐 차고, ${pct(VENT.ripe)}를 넘으면 벨켄이 터뜨릴 수 있습니다. 가득 찼을 때 맞으면 묶이므로, 둘레의 눈금이 다 차기 전에 벗어나세요.`],
  ['졸음', `레테의 자장가나 밤 안에 머물렀거나 속삭임에 맞아 쌓였습니다. 가득 차면 ${SLEEP.sec}초 동안 잠들고, 자리를 벗어나면 빠르게 가십니다.`],
  ['잠듦', `레테가 재웠습니다. 최대 체력의 ${pct(SLEEP.wake)}만큼 맞으면 깹니다. 함께 잠든 적끼리는 피해의 ${pct(DREAM.share)}(밤 안에서는 ${pct(DREAM.night)})를 나눠 입습니다. 밤 안에서는 맞아도 깨지 않습니다.`],
  ['잠 깸', `레테의 잠에서 막 깨어났습니다. ${SLEEP.rest}초 동안 다시 졸리지 않습니다.`],
  ['볕', `메리디아의 해시계나 한낮에 비친 적입니다. 메리디아의 평타에 ${pct(LIT.more)} 더 다치고, 「한낮」에도 더 다칩니다. 볕을 받은 우리 영웅은 걸음이 ${pct(LIT.speed)}, 공격 속도가 ${pct(LIT.aspd)} 빨라집니다.`],
  ['바늘 세우기', `메리디아의 해시계가 서 있는 동안 스킬을 다시 누르면 도는 바늘이 고른 쪽으로 돌아가 ${POINT.hold}초 동안 멈춥니다. 돌아간 만큼도 한 바퀴에 셉니다.`],
  ['정각의 종', `메리디아의 바늘이 한 바퀴(${DIAL.turn}초)를 돌 때마다 울립니다. 해시계 안의 우리 영웅은 최대 체력의 ${pct(CHIME.heal)}를 되찾고 적은 다칩니다.`],
  ['꽃가루', `누비의 홀씨 떼가 적에게서 모읍니다. 영웅에게서는 ${pct(FLOCK.hero)}, 다른 적에게서는 ${pct(FLOCK.mob)}씩 차고, 누비 곁에서 쉴 때도 조금씩 찹니다. 우리 영웅에게 닿으면 모두 풀려 최대 체력의 ${pct(MAIL.full)}까지 낫게 합니다.`],
  ['전리품 1~4', '도하가 얻은 전리품의 수입니다. 하나가 스킬 하나를 판이 끝날 때까지 바꾸고, 쓰러져도 잃지 않습니다. 내 정보 칸 위의 그림이 밝으면 얻은 것입니다.'],
  ['쇳조각', `도하가 적 영웅을 쓰러뜨리거나 도우면 ${SPOIL.hero}개, 공성 병사가 곁에서 쓰러지면 ${SPOIL.siege}개를 줍습니다. ${SPOIL.need}개가 모이면 아직 없는 전리품 하나를 만듭니다.`],
  ['넘은 자', `아레가 그은 선을 넘은 적입니다. ${LINE.mark}초 동안 ${pct(LINE.slow)} 느려지고, 아레에게 ${pct(LINE.more)} 더 다치며, 가름돌에 맞으면 ${STONE.stun}초 묶입니다. 몸을 가로지르는 곧은 빛줄기로 알아볼 수 있습니다.`],
  ['결투장의 벽', `아레가 세우는 둥근 벽입니다. ${WALL.sec}초 뒤 저절로 걷힙니다. 갇힌 쪽도 밖의 동료도 기둥을 칠 수 있고, 기둥 하나를 ${WALL.hits}번 치면 벽 전체가 무너집니다. 뛰어서 나가도 걷힙니다.`],
  ['노을 가득', `베스페르의 노을이 가득 찼습니다. 다음 보통 스킬 하나가 더 크고 거친 모습으로 나갑니다. 싸움이 ${GLOW.calm}초 멎으면 노을은 천천히 집니다.`],
  ['마지막 빛', `베스페르가 나눠 준 빛의 보호막을 둘렀습니다. 끝나거나 깨지면 곁의 적에게 터지고, 남은 보호막의 ${pct(WRAP.back)}는 체력이 됩니다.`],
  ['정전기', `타마르 편의 영웅이 걸으면 쌓입니다. 「정전기 가득」이 뜨면 다음 평타에서 번개가 곁의 다른 적 ${STATIC.n}에게 옮겨붙습니다. 내 영웅은 얼마나 찼는지도 보입니다.`],
  ['순풍', `타마르의 바람길에서 바람을 등지고 걷고 있습니다. 걸음이 ${pct(WIND.speed)} 빨라집니다.`],
  ['금 간 갑옷', `도하의 껍질 창날에 맞았습니다. ${THRUST.sec}초 동안 방어력이 ${pct(THRUST.armor)} 줄어듭니다.`],
  ['받는 이', `누비의 홀씨에 닿은 적입니다. ${NOTE.sec}초 동안 누구에게 맞아도 ${pct(NOTE.more)} 더 다칩니다.`],
  ['상병, 하사, 상사', `하겐에게 훈장을 받아 오른 계급입니다. ${AWARD.sec}초 동안 한 계급마다 영웅은 공격력이 ${pct(RANK.atk)} 오르고 받는 피해가 ${pct(RANK.taken)} 줄며, 병사는 피해가 ${pct(RANK.hit)} 오르고 받는 피해가 ${pct(RANK.cut)} 줄어듭니다. 계급을 단 이가 쓰러지면 하겐이 이름을 불러 ${NAME.sec}초 동안 곁의 우리 영웅 공격력이 ${pct(NAME.atk)} 오릅니다.`],
  [`훈장 1~${MERIT.max}`, `하겐이 싸워서 얻은 훈장의 수입니다. 적 영웅을 평타로 맞히면 공이 ${pct(MERIT.swing)}, 스킬로 맞히면 ${pct(MERIT.art)}, 다른 적을 맞히면 ${pct(MERIT.mob)} 찹니다. 가득 차면 하나가 생기고, 「훈장 수여」에 씁니다. 쓰러져도 잃지 않습니다.`],
  ['버티기', `하겐의 「전원 차렷」을 받았습니다. 쓰러질 피해를 한 번 버티고 체력 ${pct(ATTEN.save)}로 일어섭니다.`],
  ['물듦', `이바르의 오로라에 닿았습니다. ${DYE.sec}초 동안 숨거나 멀어져도 상대 편에게 보이고, 이바르의 불빛과 고드름이 노립니다.`],
  ['별자리', `라엘이 띄운 별 셋이 이어진 자리입니다. 별 사이가 모두 ${SIGN.far} 안이어야 이어집니다. 안의 우리 영웅은 공격력이 ${pct(SIGN.atk)} 오르고 받는 피해가 ${pct(SIGN.taken)} 줄며, 적은 타면서 느려집니다. 별 사이가 평균 ${SIGN.near} 이하면 ${SIGN.best}배, ${SIGN.wide}이면 ${SIGN.low}배입니다.`],
  ['지는 별', `라엘의 별은 ${STAR.sec}초가 지나거나 넷째 별에 밀려나면 떨어집니다. ${FALLING.late}초 뒤 떨어질 자리가 먼저 보이고, 둘레 ${FALLING.r} 안의 적이 다칩니다.`],
  [`패 1~${HAND.max}장, 패 겹침`, `리코가 손에 든 패입니다. 칼·장화·심장·폭탄 네 가지이고 발밑에도 보입니다. 서로 다른 패가 많을수록 함께 세져 넷이면 ${PLAY.mul[4]}배입니다. 같은 패가 겹치면 절반으로 줄지만 「패 펴기」도 절반만 기다립니다. 칼은 부채꼴 피해 ${FACE.blade}배, 장화는 걸음, 심장은 회복, 폭탄은 고른 자리의 폭발입니다.`],
  ['판돈', `리코의 동전에 맞았습니다. ${STAKE.sec}초 동안 상대 편에게 받는 피해가 ${pct(STAKE.more)} 늘어납니다. 그동안 쓰러지면 리코와 곁의 우리 영웅이 ${STAKE.gold}골드씩 똑같이 나눕니다.`],
  [`나이테 1~${RINGS.max}`, `시구르가 돌아오는 도끼로 적을 벨 때마다 늘어납니다. 한 줄마다 공격력이 ${pct(RINGS.atk)} 오르고 받는 피해가 ${pct(RINGS.taken)} 줄어듭니다.`],
  ['서리 갑주', `보레아가 둘러 준 얼음 갑옷입니다. ${RIME.sec}초 동안 받는 피해가 ${pct(RIME.taken)} 줄고, 가까이에서 친 적에게는 냉기가 한 겹 쌓입니다.`],
  ['공성 모드', `아이언클레드가 그 자리에 몸을 고정했습니다. 걷지 못하는 대신 사거리가 ${pct(SIEGE.range)}, 공격력이 ${pct(SIEGE.atk)} 늘고 방어력이 ${SIEGE.armor} 오릅니다.`],
  ['빛의 층', `야누의 두 몸 가운데 붙어서 싸우는 몸입니다. 공격력이 ${pct(LAYER.atk)} 늘고 방어력이 ${LAYER.armor} 오릅니다.`],
  ['그늘의 층', `야누의 두 몸 가운데 멀리서 쏘는 몸입니다. 사거리가 ${LAYER.range}로 늘어납니다.`],
  ['행군', `야누가 ${MARCH.sec}초 동안 두 몸으로 함께 싸웁니다. 두 층의 이로움을 모두 얻고 공격력이 ${pct(MARCH.atk)} 늘어납니다.`],
  ['피신', `야누가 다른 층으로 사라졌습니다. ${REFUGE.sec}초 동안 맞지 않고, 걸을 수는 있지만 공격하지 못합니다.`],
  ['저편', `미로가 다른 차원으로 보냈습니다. ${BEYOND.sec}초 동안 아무도 건드리지 못합니다. 돌아올 때 스킬 피해를 받고 잠깐 묶입니다.`],
  ['어둠', `녹스가 드리운 어둠 속에 있습니다. 사거리가 ${pct(DARK.range)} 줄어듭니다.`],
  ['집광', `헬리아가 ${RAY.sec}초 동안 긴 광선을 쏘고 있습니다. 그동안 걷거나 다른 스킬을 쓰지 못합니다.`],
  ['포식 광란', `베스파가 자신과 곁의 우리 영웅에게 나눠 주었습니다. ${BROOD.feast}초 동안 준 피해의 ${pct(BROOD.steal)}를 더 되찾고 공격 속도가 ${pct(BROOD.aspd)} 빨라집니다.`],
  ['크레셴도', '토니카가 자신과 곁의 우리 영웅에게 나눠 주었습니다. 5초 동안 걸음과 공격 속도가 15%, 공격력이 6% 오릅니다.'],
  ['배웅', `오연의 「마지막 배웅」을 받았습니다. ${VOW.sec}초 동안 쓰러지지 않고, 끝나면 잃은 체력의 ${pct(VOW.heal)}를 되찾습니다.`],
  ['저울', '아우레아가 하늘에 천칭을 펼쳤습니다. 둘레의 우리 영웅이 받는 피해를 담았다가, 끝나는 순간 둘레의 적에게 돌려줍니다.'],
  ['생체량', `셀린이 모은 양입니다. 곁에서 병사가 쓰러지면 ${FLESH.troop}, 영웅이 쓰러지면 ${FLESH.hero}를 얻고, ${FLESH.full}이 차면 변이합니다.`],
  ['고치', `셀린이 대변이를 준비합니다. ${MUTATE.shell}초 동안 움직이지 못하는 대신 받는 피해가 ${pct(MUTATE.taken)} 줄어듭니다.`],
  ['대변이', `셀린이 궁극기로 큰 몸이 되었습니다. ${MUTATE.sec}초 동안 최대 체력이 ${pct(MUTATE.hp)}, 공격력이 ${pct(MUTATE.atk)} 늘어납니다.`],
  ['공중, 땅속', '스킬로 날아오르거나 땅속으로 들어갔습니다. 그동안 맞지 않습니다.'],
  ['느려짐', '걷는 속도가 줄었습니다.'],
  ['귀환 중', `${RECALL}초 동안 가만히 서 있으면 본진 쉼터로 돌아갑니다. 쉼터에서는 체력이 빨리 차고 물건을 살 수 있습니다. 움직이거나 공격하거나 맞으면 끊깁니다.`],
  ['가는 중, 모이는 중, 미는 중, 물러나는 중, 거수 사냥', `내가 보낸 신호를 동료가 따르는 동안 그 동료의 이름 옆에 뜹니다. 「${SIGNALS.here.name}」는 ${SIGNALS.here.sec}초, 「${SIGNALS.gather.name}」는 ${SIGNALS.gather.sec}초, 「${SIGNALS.push.name}」는 ${SIGNALS.push.sec}초, 「${SIGNALS.back.name}」는 ${SIGNALS.back.sec}초, 「${SIGNALS.giant.name}」는 ${SIGNALS.giant.sec}초까지 따릅니다. 체력이 얼마 남지 않은 동료는 따르지 않습니다.`],
  ['적장', `관문 「${GATES.chief.name}」에서 쓰러뜨려야 하는 적 영웅입니다. 다른 적보다 최대 체력이 ${pct(CHIEF.hp - 1)}, 주는 피해가 ${pct(CHIEF.dmg - 1)} 많고 물러서지 않습니다. 작은 지도에서는 노란 고리를 두릅니다.`],
  ['숙주', '베스파가 「군락 점령」으로 빼앗은 적 병사입니다. 옆에 적힌 시간이 지나면 쓰러집니다.'],
  ['싹, 덤불, 나무', '루엔이 심은 식물이 자란 단계입니다. 옆의 숫자는 다음 단계로 자라기까지 남은 시간이고, 나무는 시들기까지 남은 시간입니다.'],
  ['숨음', '수풀 속에 있어 적에게 보이지 않습니다. 적이 같은 수풀에 들어오거나 바짝 다가오면 들키고, 공격하거나 스킬을 쓰면 잠깐 드러납니다.'],
  ['매복', '크쉬르가 땅속에 숨은 상태입니다. 포탑이나 바짝 붙은 적에게만 보이고, 맞으면 잠깐 들킵니다.'],
  ['허물 벗음', `케흐트의 「탈피」나 「대탈피」로 허물을 벗었습니다. ${HUSK.haste}초 동안 이동 속도가 ${pct(HUSK.speed)} 빨라집니다.`],
  ['광란', `셀린이 ${FRENZY.sec}초 동안 공격 속도가 ${pct(FRENZY.aspd)}, 이동 속도가 ${pct(FRENZY.speed)} 빨라졌습니다. 「변이」나 「대변이」 중이면 준 피해의 ${pct(FRENZY.steal)}만큼 체력도 되찾습니다.`],
  ['변이', '셀린의 몸이 커지고 공격력이 늘어난 상태입니다. 「생체량」이 10까지 차면 켜집니다.'],
  ['증거 1~3', `카논이 적어 둔 증거의 장 수입니다. ${PROOF.keep}초 동안 새로 적히지 않으면 사라집니다.`],
  ['판결', `증거가 ${PROOF.full}장 찼습니다. ${PROOF.wait}초 뒤 최대 체력의 ${pct(PROOF.share)}를 잃습니다.`],
  [`벼림 1~${FORGE.max}`, `포르낙스가 별 조각을 모아 오른 단계입니다. 한 단계마다 공격력 ${pct(FORGE.atk)}와 최대 체력 ${pct(FORGE.hp)}를 얻습니다.`],
];

const LEVEL_KEY = 'astra-arena.level';
const MAP_KEY = 'astra-arena.map';
const LAST_KEY = 'astra-arena.lastMap';
const isMap = (v: string | null): MapId | null => MAP_IDS.find((m) => m === v) ?? null;
const savedMap = (): MapPick => { try { const v = localStorage.getItem(MAP_KEY); return v === 'any' ? 'any' : isMap(v) ?? 'horizon'; } catch { return 'horizon'; } };
const lastMap = (): MapId | null => { try { return isMap(localStorage.getItem(LAST_KEY)); } catch { return null; } };
const RULE_KEY = 'astra-arena.rule';
const savedRule = (): RuleKey => { try { const v = localStorage.getItem(RULE_KEY); return RULE_KEYS.find((k) => k === v) ?? 'std'; } catch { return 'std'; } };
const HERO_KEY = 'astra-arena.hero';
const savedHero = (): HeroKey => { try { const v = localStorage.getItem(HERO_KEY); return HERO_KEYS.find((k) => k === v) ?? 'velo'; } catch { return 'velo'; } };
const GOAL: Record<MapId, string> = { horizon: '포탑 셋을 차례로 부수고 적의 본진 나이트폴을 무너뜨리면 이깁니다.', sylvan: '두 길 가운데 하나를 뚫고, 본진 포탑과 적의 본진 나이트폴을 무너뜨리면 이깁니다.', glacia: '세 길 가운데 하나를 뚫고, 본진 포탑과 적의 본진 나이트폴을 무너뜨리면 이깁니다.', stellar: '두 길 가운데 하나를 뚫고 적의 본진 나이트폴을 무너뜨리면 이깁니다. 한가운데 장치를 차지하면 적의 포탑 뒤로 가는 별다리가 놓입니다.', solis: '큰길의 포탑 셋을 차례로 부수고 적의 본진 나이트폴을 무너뜨리면 이깁니다. 뒷골목의 거울탑을 켜면 큰길에 우리를 돕는 빛의 길이 놓입니다.' };
const goalOf = (map: MapId, rule: RuleKey): string => (RULES[rule].kills ? `적 영웅을 먼저 ${RULES[rule].kills}번 쓰러뜨리면 이깁니다. 본진을 무너뜨려도 이깁니다.` : GOAL[map]);
/** 결투에서 처치를 먼저 채워 끝났으면 그 수, 아니면 0 */
const goalMet = (a: ArenaState): number => { const n = RULES[a.rule].kills; return n && a.winner && killsOf(a, a.winner) >= n ? n : 0; };
const WAY_KEY = 'astra-arena.way';
const savedWay = (): Way => { try { const v = localStorage.getItem(WAY_KEY); return v === 'gate' || v === 'today' ? v : 'one'; } catch { return 'one'; } };
const savedLevel = (): Level => { try { const v = localStorage.getItem(LEVEL_KEY); return isLevel(v) ? v : 'normal'; } catch { return 'normal'; } };

/** 지금 하는 판. run: 적어 두었다가 되살린 판 */
interface Game { hero: HeroKey; level: Level; map: MapId; rule: RuleKey; practice: boolean; /** 무작위로 뽑은 전장. 다시 하면 새로 뽑는다 */ any?: boolean; run?: { a: ArenaState; id: string }; /** 관문 돌파의 관문 */ gate?: GateRun }

export function ArenaApp() {
  const [level, pickLevel] = useState<Level>(savedLevel);
  const setLevel = (v: Level) => { pickLevel(v); try { localStorage.setItem(LEVEL_KEY, v); } catch { /* 이번만 */ } };
  const [pickedMap, pickMap] = useState<MapPick>(savedMap);
  // 무작위면 다음 전장을 미리 뽑아 둔다. 전장 파일을 앞서 받아 두려는 것이고, 화면에는 이름을 알리지 않는다
  const [draw, setDraw] = useState<MapId>(() => drawMap(lastMap())), map = pickedMap === 'any' ? draw : pickedMap;
  /** 이 전장으로 시작한다: 적어 두고 다음 것을 뽑는다 */
  const spend = (m: MapId): MapId => { try { localStorage.setItem(LAST_KEY, m); } catch { /* 이번만 */ } setDraw(drawMap(m)); return m; };
  const setMap = (v: MapPick) => { pickMap(v); try { localStorage.setItem(MAP_KEY, v); } catch { /* 이번만 */ } };
  const [rule, pickRule] = useState<RuleKey>(savedRule);
  const setRule = (v: RuleKey) => { pickRule(v); try { localStorage.setItem(RULE_KEY, v); } catch { /* 이번만 */ } };
  const [way, pickWay] = useState<Way>(savedWay);
  const setWay = (v: Way) => { pickWay(v); try { localStorage.setItem(WAY_KEY, v); } catch { /* 이번만 */ } };
  const [room, setRoom] = useState(false); // 관문 사이 화면
  const [hero, pickHero] = useState<HeroKey>(savedHero);
  const setHero = (k: HeroKey) => { pickHero(k); try { localStorage.setItem(HERO_KEY, k); } catch { /* 이번만 */ } };
  const [round, setRound] = useState(0);
  const [game, setGame] = useState<Game | null>(null);
  // 사파리는 터치 듣는 곳이 있어야 손가락으로 누른 단추에 눌림 모양(:active)을 보여 준다
  useEffect(() => { const f = () => {}; document.addEventListener('touchstart', f, { passive: true }); return () => document.removeEventListener('touchstart', f); }, []);
  // 하던 판은 적어 둔 영웅·전장·규칙으로 연다. 고르기 화면에서 골라 둔 것은 그대로 둔다
  const back = (): boolean => { const r = openRun(); if (!r) return false; const { hero, level, map, rule } = r.head; setHero(hero); setGame({ hero, level, map, rule, practice: false, run: { a: r.a, id: r.head.id } }); setRound((n) => n + 1); return true; };
  // 관문 돌파: 관문에 들어가고, 하던 관문을 잇고, 새 도전을 시작한다
  const fight = (r: GateRun, run?: Game['run']) => { const g = run ? r : enter(r); saveRun(g); setGame({ hero: g.hero, level: g.level, map: planNow(g).map, rule: 'gate', practice: false, gate: g, run }); setRoom(false); setRound((n) => n + 1); };
  const goOn = (): boolean => { const r = loadRun(); if (!r) return false; setHero(r.hero); if (r.stage !== 'play') { setGame(null); setRoom(true); return true; } const o = openRun('.gate'); fight(r, o && mineIs(r, o.a) ? { a: o.a, id: o.head.id } : undefined); return true; };
  const climb = (h: HeroKey, l: Level, day?: string) => { quitRun(); dropRun('.gate'); saveRun(newRun(h, l, day ? daySeed(day) : Math.floor(Math.random() * 1e9), day)); setGame(null); setRoom(false); setTimeout(() => setRoom(true)); };
  const toRoom = useCallback(() => { setGame(null); setRoom(true); }, []), toPick = useCallback(() => setRoom(false), []);
  if (room && !game) return <GateRoom onFight={fight} onAgain={(r) => climb(r.hero, r.level, r.day)} onLeave={toPick} />;
  return game
    ? <Match key={round} {...game} onGate={toRoom} onAgain={() => { setGame({ ...game, run: undefined, map: game.practice || game.gate ? game.map : spend(game.any ? draw : game.map) }); setRound((n) => n + 1); }} onBack={game.gate ? goOn : back} onLeave={() => setGame(null)} />
    : <Pick way={way} setWay={setWay} onGate={goOn} hero={hero} setHero={setHero} level={level} setLevel={setLevel} map={map} any={pickedMap === 'any'} setMap={setMap} rule={rule} setRule={setRule} onBack={back} onStart={(m) => { sfx.ui('confirm'); if (m === 'real' && way !== 'one') climb(hero, level, way === 'today' ? today() : undefined); else setGame({ hero, level, map: m === 'drill' ? map : spend(map), rule, practice: m === 'drill', any: m !== 'drill' && pickedMap === 'any' }); }} />;
}

/* ───────────── 영웅 고르기 ───────────── */

const VIEWS: Array<[RosterView, string]> = [['all', '전체'], ['recent', '최근'], ['fav', '즐겨찾기']];

function Pick({ way, setWay, onGate, hero, setHero, level, setLevel, map, any, setMap, rule, setRule, onStart, onBack }: { way: Way; setWay: (w: Way) => void; /** 하던 관문 돌파를 잇는다 */ onGate: () => boolean; /** 하던 판을 연다. 되살리지 못했으면 false */ onBack: () => boolean; /** 이번에 할 전장. any 면 무작위로 뽑아 둔 것이라 화면에 알리지 않는다 */ map: MapId; any: boolean; setMap: (m: MapPick) => void; rule: RuleKey; setRule: (r: RuleKey) => void; hero: HeroKey; setHero: (k: HeroKey) => void; level: Level; setLevel: (l: Level) => void; onStart: (mode: 'real' | 'drill') => void }) {
  // 글쇠 안내 줄은 화면을 열 때 한 번만 정한다: 도중에 생기면 화면이 밀려 첫 누름이 빗나간다
  const h = HEROES[hero], live = usePc(), [pc] = useState(live);
  // 고르는 동안 전투에 쓸 파일을 미리 받아 둔다 (그림이 먼저 뜨도록 잠깐 기다린다)
  useEffect(() => { if (!canUse3D()) return; const t = setTimeout(() => { fetchField(true).catch(() => { /* 전투에 들어갈 때 다시 받는다 */ }); }, 400); return () => clearTimeout(t); }, []);
  useEffect(() => { if (!canUse3D()) return; const t = setTimeout(() => prefetchBattle(MAPS[map].mission, FIELD_FILES, OLD_MODELS), 1200); return () => clearTimeout(t); }, [map]);
  // 고른 영웅이 잠깐 그대로면 그 몸을 미리 짓는다. 화면 뒤의 일꾼이 하므로 목록을 넘겨도 버벅이지 않는다
  useEffect(() => { if (!canUse3D()) return; const t = setTimeout(() => { fetchField().then((m) => m.prepare(HEROES[hero].unitId)).catch(() => { /* 전투에 들어갈 때 짓는다 */ }); }, 900); return () => clearTimeout(t); }, [hero]);
  const [logs, setLogs] = useState(readArenaLogs);
  const [view, setView] = useState<RosterView>('all'), [favs, setFavs] = useState(() => readFavs(HERO_KEYS));
  const recent = recentHeroes(logs, HERO_KEYS), shown = shownHeroes(view, HERO_KEYS, recent, favs);
  // 병과마다 한 줄. 줄마다 칸 수를 맞춰 타일의 너비가 같게 한다
  const rows = CLASS_KEYS.map((c) => [c, shown.filter((k) => HEROES[k].cls === c)] as const).filter(([, keys]) => keys.length);
  const slots = Math.max(...CLASS_KEYS.map((c) => HERO_KEYS.filter((k) => HEROES[k].cls === c).length));
  /** 보이는 영웅 가운데 아무나 (지금 고른 영웅은 빼고) */
  const lucky = () => { const pool = (shown.length ? shown : HERO_KEYS).filter((k) => k !== hero); if (!pool.length) return; sfx.ui('select'); setHero(pool[Math.floor(Math.random() * pool.length)]); };
  // 고른 영웅이 가려져 있으면 보이는 자리로 목록을 민다 (화면이 낮아 목록이 넘칠 때)
  const roll = useRef<HTMLDivElement>(null);
  useEffect(() => { const l = roll.current, c = l?.querySelector<HTMLElement>('.ar-card.on'); if (!l || !c) return; const a = l.getBoundingClientRect(), b = c.getBoundingClientRect(); if (b.top < a.top || b.bottom > a.bottom) l.scrollTop += b.top - a.top - (a.height - b.height) / 2; }, [hero, view]);
  const [list, setList] = useState(false);
  const [run, setRun] = useState(findRun), forget = () => { dropRun(); setRun(null); };
  const [climb, setClimb] = useState(loadRun), gated = way !== 'one', quit = () => { quitRun(); dropRun('.gate'); setClimb(null); setLogs(readArenaLogs()); };
  useEffect(() => { if (climb && (climb.stage === 'over' || climb.stage === 'clear')) quit(); }, []); // 결과를 다 보기 전에 닫은 도전
  const [news, setNews] = useState(false);
  const [setup, setSetup] = useState(false);
  const [snd, setSnd] = useState(false);
  const [aim, setAim] = useState(mouseAim);
  useEffect(() => { sfx.startMenuMusic(); return () => sfx.stopMenuMusic(); }, []);
  // 다른 기기에서 한 판도 보이게 들어올 때, 다른 기기나 앱에서 돌아올 때, 인터넷이 다시 이어질 때 맞춘다
  useEffect(() => {
    let on = true, last = 0;
    const go = () => { if (document.hidden || Date.now() - last < 15000) return; last = Date.now(); void syncArena().then((r) => { if (on && r === 'ok') setLogs(readArenaLogs()); }); };
    go(); document.addEventListener('visibilitychange', go); window.addEventListener('online', go);
    return () => { on = false; document.removeEventListener('visibilitychange', go); window.removeEventListener('online', go); };
  }, []);
  const tally = arenaTally(logs), all = tally.get('')!, one = tally.get(hero);
  return (
    <main className="ar-pick">
      <header className={all.n ? undefined : 'first'}>
        <h1>포르타 아스트라: 아레나 <button className="ar-ver" onClick={() => { sfx.ui('open'); setNews(true); }}>{ARENA_VERSION} 업데이트 기록</button><button className="ar-ver" onClick={() => { sfx.ui('open'); setSnd(true); }}>설정</button></h1>
        <p>3대3으로 겨룹니다. {gated ? '짧은 관문 다섯을 이어서 깹니다. 관문을 깰 때마다 축복을 하나 고르고, 두 번 지면 끝납니다.' : any && !RULES[rule].kills ? '포탑을 부수며 나아가 적의 본진 나이트폴을 무너뜨리면 이깁니다.' : goalOf(map, rule)}</p>
        <p className="ar-map"><b>{gated ? WAYS[way].name : any ? ANY.name : MAPS[map].mission.name}</b> {gated ? (way === 'today' ? '하루 동안 같은 관문이 나옵니다' : '시작할 때마다 관문을 새로 뽑습니다') : any ? ANY.note : MAPS[map].mission.briefing}</p>
        <button className="rc-open" onClick={() => { sfx.ui('open'); setList(true); }}><LogMark size={28} /><b>전적</b><small>{all.n ? `${all.n}판 ${all.w}승, ` : ''}과제 {doneIds(logs).size}/{CHALLENGES.length}</small></button>
      </header>
      {(run || climb) && <div className={run && climb ? 'ar-backs two' : 'ar-backs'}>
        {climb && <GateCard r={climb} onDrop={quit} onGo={() => { if (onGate()) sfx.ui('confirm'); else setClimb(null); }} />}
        {run && <ResumeCard run={run} onDrop={forget} onGo={() => { if (onBack()) sfx.ui('confirm'); else setRun(null); }} />}
      </div>}
      <div className="ar-pick-body">
        <section className="ar-roster" aria-label="영웅 목록">
          <div className="ar-sift">
            <div role="group" aria-label="골라 보기">{VIEWS.map(([v, word]) => (
              <button key={v} aria-pressed={view === v} className={view === v ? 'on' : ''} onClick={() => { sfx.ui('select'); setView(v); }}>{v === 'recent' && <i className="ar-dot" aria-hidden />}{v === 'fav' && <span className="ar-fav-mark" aria-hidden>★</span>}{word}{v !== 'all' && <small>{(v === 'recent' ? recent : favs).length}</small>}</button>
            ))}</div>
            <button className="ar-lucky" aria-label="아무 영웅이나 고르기" onClick={lucky}>아무나</button>
          </div>
          <div className="ar-cards" ref={roll} role="radiogroup" aria-label="영웅 고르기">
            {rows.map(([c, keys]) => (
              <div key={c} className="ar-kind" role="group" aria-label={CLASSES[c].name}>
                <h3><Mark k={c} size={18} /><b style={{ color: CLASSES[c].color }}>{CLASSES[c].name}</b><small>{CLASSES[c].note}</small></h3>
                <div className="ar-tiles">
                  {keys.map((k) => { const m = masteryOf(logs, k), late = recent.includes(k), fav = favs.includes(k); return (
                    <button key={k} role="radio" aria-checked={k === hero} aria-label={`${HEROES[k].name}${m.points > 0 ? `, 숙련도 ${m.step}단계` : ''}${late ? ', 최근에 함' : ''}${fav ? ', 즐겨찾기' : ''}`} className={`ar-card${k === hero ? ' on' : ''}`} style={vars({ '--hero': HEROES[k].color })} onClick={() => { sfx.ui('select'); setHero(k); }}>
                      <span className="ar-face"><img src={face(k)} alt="" draggable={false} />{m.points > 0 && <Badge m={m} />}{fav && <span className="ar-fav-mark" aria-hidden>★</span>}{late && <i className="ar-dot" aria-hidden />}</span>
                      <b>{HEROES[k].name}</b>
                    </button>
                  ); })}
                  {Array.from({ length: slots - keys.length }, (_, i) => <i key={i} className="ar-gap" aria-hidden />)}
                </div>
              </div>
            ))}
            {!rows.length && <div className="ar-none"><p>{view === 'recent' ? '아직 끝까지 치른 판이 없습니다. 한 판을 마치면 그때 쓴 영웅이 여기에 모입니다.' : '즐겨찾기한 영웅이 없습니다. 오른쪽 영웅 이름 곁의 별을 누르면 여기에 모입니다.'}</p><button className="ar-lucky" onClick={() => { sfx.ui('select'); setView('all'); }}>전체 보기</button></div>}
          </div>
        </section>
        <section className="ar-info" style={vars({ '--hero': h.color })}>
          <Podium hero={hero} own={one} mastery={masteryOf(logs, hero)} logs={logs} fav={favs.includes(hero)} onFav={() => { sfx.ui('select'); const next = toggleFav(favs, hero); setFavs(next); writeFavs(next); }} />
          <p className="ar-intro" key={`intro-${hero}`}>{passiveOf(h).intro}</p>
          <Kit key={hero} h={h} />
          <button className="ar-rules" onClick={() => { sfx.ui('open'); setSetup(true); }}>{gated ? <><span><b>{WAYS[way].name}</b><small>방식</small></span><span><b>관문 다섯</b><small>길이</small></span></> : <><span><b>{any ? ANY.name : MAPS[map].mission.name}</b><small>전장</small></span><span><b>{RULES[rule].name}</b><small>규칙</small></span></>}<span><b>{LEVELS[level].name}</b><small>난이도</small></span><u>바꾸기</u></button>
          <div className="ar-go">{gated ? (climb ? <Sure className="ar-start" label={`${josa(h.name, '으로/로')} 관문 시작`} ask="하던 도전을 끝내고 시작할까요?" onYes={() => onStart('real')} /> : <button className="ar-start" onClick={() => onStart('real')}>{josa(h.name, '으로/로')} 관문 시작</button>) : run && !run.old ? <Sure className="ar-start" label={`${josa(h.name, '으로/로')} 시작`} ask="하던 판을 버리고 시작할까요?" onYes={() => { forget(); onStart('real'); }} /> : <button className="ar-start" onClick={() => { forget(); onStart('real'); }}>{josa(h.name, '으로/로')} 시작</button>}<button className="ar-train" onClick={() => onStart('drill')}>연습 판</button></div>
        </section>
      </div>
      {pc && <footer>오른쪽 클릭이나 화살표로 걷고, 왼쪽 클릭이나 스페이스로 공격합니다. 스킬은 Q, W, E, 궁극기는 R, 귀환은 B, 상점은 P입니다.</footer>}
      <Show>{list && <Records onClose={() => { setList(false); setLogs(readArenaLogs()); }} />}</Show>
      <Show>{snd && (
        <div className="ar-modal" onClick={() => setSnd(false)}><div className="ar-prefs" role="dialog" aria-label="설정" onClick={(e) => e.stopPropagation()}>
          <h2>설정</h2><GfxSetting /><Volume />
          <GradeSetting /><BuySetting /><CutSwitch /><GuideSwitch played={all.n} />
          {pc && <AimSwitch on={aim} set={setAim} />}
          <SyncRow onDone={() => setLogs(readArenaLogs())} />
          <div className="ar-row"><button className="ar-btn main" onClick={() => setSnd(false)}>닫기</button></div>
        </div></div>
      )}</Show>
      <Show>{setup && <Setup way={way} setWay={setWay} map={any ? 'any' : map} setMap={setMap} rule={rule} setRule={setRule} level={level} setLevel={setLevel} onClose={() => setSetup(false)} />}</Show>
      <Show>{news && (
        <div className="ar-modal" onClick={() => setNews(false)}><div className="ar-result ar-news" role="dialog" aria-label="업데이트 기록" onClick={(e) => e.stopPropagation()}>
          <h2>업데이트 기록</h2>
          <div className="ar-scroll">{ARENA_CHANGELOG.map((v) => <section key={v.version}><h3>{v.version} {v.title} <small>{v.date}</small></h3><ul>{v.changes.map((c) => <li key={c.text}><b>{c.category}</b> {c.text}</li>)}</ul></section>)}</div>
          <div className="ar-row"><button className="ar-btn main" onClick={() => setNews(false)}>닫기</button></div>
        </div></div>
      )}</Show>
    </main>
  );
}

/** 고른 영웅의 가로 초상. 얼굴이 칸 안에서도 그림에서와 같은 자리에 오게 맞춘다. 이름과 즐겨찾기, 내 기록과 숙련도, 영웅 과제가 함께 선다 */
function Podium({ hero, mastery, own, logs, fav, onFav }: { mastery: Mastery; own?: { n: number; w: number }; hero: HeroKey; logs: ArenaLog[]; fav: boolean; onFav: () => void }) {
  const h = HEROES[hero], [up, setUp] = useState<HeroKey | null>(null), [tall, setTall] = useState<HeroKey | null>(null); // tall: 가로 초상이 아직 없어 세로 초상을 오른쪽에 세운 영웅
  return (
    <div className="ar-podium" style={vars({ '--x': `${100 * FACE_X[hero]}%` })}>
      <div className="ar-art"><img key={hero} className={`${up === hero ? 'up' : ''}${tall === hero ? ' tall' : ''}`} src={`./portraits/wide/${hero}.webp`} alt={`${h.name} 초상화`} draggable={false} {...{ fetchpriority: 'high' }} onLoad={() => { setUp(hero); new Image().src = bust(hero); /* 불러오기 화면의 큰 그림 */ }} onError={(e) => { const i = e.currentTarget; if (!i.src.includes('/wide/')) return; setTall(hero); i.src = bust(hero); }} /></div>
      <div className="ar-title" key={hero}><h2>{h.name}</h2><button className="ar-fav" aria-pressed={fav} aria-label={fav ? `${h.name} 즐겨찾기에서 빼기` : `${h.name} 즐겨찾기에 넣기`} onClick={onFav}>{fav ? '★' : '☆'}</button><p>{CLASSES[h.cls].name}, {h.role}{originalOf(hero) && <em className="ar-orig">{ORIGINAL_MARK}</em>}</p></div>
      <div className="ar-mine">{mastery.points > 0 ? <MasteryBar m={mastery} /> : <span className="ar-fresh">아직 해 보지 않은 영웅입니다</span>}{own && <p className="rc-own">이 영웅으로 {own.n}판 {own.w}승</p>}<HeroTasks logs={logs} hero={hero} /></div>
    </div>
  );
}

/** 고른 영웅의 힘 여섯: 고유 패시브, 스킬 셋, 궁극기, 병과의 힘. 그림을 누르면 그 설명이 아래에 뜬다 */
function Kit({ h }: { h: (typeof HEROES)[HeroKey] }) {
  const [at, setAt] = useState(0), [note, setNote] = useState(false), p = passiveOf(h), c = CLASSES[h.cls];
  const tabs: Array<{ id: string; label: string; icon: ReactNode; name: string; meta: string; desc: string; grow?: string }> = [
    { id: 'pas', label: '패시브', icon: <PassiveIcon k={h.key} size={ICON} />, name: p.name, meta: '고유 패시브', desc: p.text },
    ...h.skills.map((s, i) => ({ id: s.id, label: i === 3 ? '궁극기' : `스킬 ${i + 1}`, icon: <SkillIcon id={s.icon} size={ICON} />, name: s.name, meta: `${i === 3 ? '궁극기, ' : ''}레벨 ${UNLOCK[i]}부터, ${AIM_WORD[s.aim]}, 대기 ${s.cd}초`, desc: s.desc, grow: growWords(h, i) })),
    { id: 'cls', label: '병과', icon: <Mark k={h.cls} size={30} />, name: c.trait, meta: `${c.name}의 고유한 힘. ${c.note}`, desc: c.desc },
  ];
  const t = tabs[at];
  return (
    <div className="ar-powers">
      <div className="ar-chips" role="tablist" aria-label={`${h.name}의 힘`}>{tabs.map((x, i) => <button key={x.id} role="tab" aria-selected={i === at} aria-label={`${x.label}, ${x.name}`} className={`${i === at ? 'on' : ''}${x.id === 'cls' ? ' cls' : ''}`} onClick={() => { if (i !== at) sfx.ui('select'); setAt(i); }}><span>{x.icon}</span><small>{x.label}</small></button>)}</div>
      <div className="ar-say" role="tabpanel" key={t.id}>
        <h3>{t.name}</h3><small>{t.meta}</small>
        <p>{t.desc}</p>
        {t.grow !== undefined && <button className="ar-grow" aria-expanded={note} onClick={() => { sfx.ui('select'); setNote(!note); }}><small>강화하면 느는 것: {t.grow}</small><u>{note ? '접기' : '강화 설명'}</u></button>}
        {t.grow !== undefined && note && <p className="ar-grade-note" ref={(e) => e?.scrollIntoView({ block: 'nearest' })}>{GRADE_NOTE}</p>}
      </div>
    </div>
  );
}

/* ───────────── 한 판 ───────────── */

function Match({ hero, level, map, rule, practice, run, gate, onGate, onAgain, onBack, onLeave }: Game & { /** 관문이 끝났다 */ onGate: () => void; onAgain: () => void; /** 적어 둔 판을 다시 연다 */ onBack: () => boolean; onLeave: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null); useTwoHands(box);
  const [view, setView] = useState<ArenaView | null>(null);
  const [stage, setStage] = useState<'load' | 'play' | 'nogl' | 'fail'>('load');
  const [menu, setMenu] = useState(false), [grip, letGo] = useReducer((n: number) => n + 1, 0); // grip: 쥐고 있던 손을 모두 놓은 횟수
  const keep = useRef<Keeper | null>(null), [from] = useState(run?.a.b.time);
  const [team, setTeam] = useState<Array<{ k: HeroKey; foe: boolean; me: boolean }>>([]);
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const [guide, setGuideNow] = useState<Guide | null>(() => (!practice && !gate && !(run && run.a.b.time > 120) && guideOn(readArenaLogs().length) ? new Guide() : null)), tick = useRef(guide); tick.current = guide;

  useEffect(() => {
    if (!canUse3D()) { setStage('nogl'); return; }
    let live = true;
    const q = new URLSearchParams(location.search);
    const field = run?.a ?? createArena({ hero, seed: Math.floor(Math.random() * 1e9), auto: q.has('auto'), level, practice, map, rule, ...(gate ? { seed: startOf(gate).plan.seed, gate: startOf(gate), teams: { player: [gate.hero, ...gate.mates], enemy: planNow(gate).foes } } : {}) });
    field.heroes[0].auto = gradeAuto(); field.heroes[0].shopAuto = buyAuto();
    setTeam(field.heroes.map((h) => ({ k: h.def.key, foe: h.side !== 'player', me: h.me })));
    let undo = () => { /* 화면 코드를 받기 전에 나가면 치울 것이 없다 */ };
    const fail = (e: unknown) => { console.error('[아레나] 준비 실패', e); if (live) setStage('fail'); };
    fetchField().then(({ ArenaView }) => {
      if (!live || !cv.current) return;
      const v = new ArenaView(field, cv.current);
      if (q.has('debug')) Object.assign(window, { __arena: v });
      v.onLost = () => { setStage('fail'); setTimeout(() => keep.current?.save()); }; // 그리던 손을 다 놓은 뒤에 적는다
      const off = v.subscribe(() => { const g = tick.current; if (g && !v.a.winner) { const was = g.over; g.tick(v.a); if (g.over && !was) setGuide(false); } keep.current?.watch(v.fps); redraw(); });
      const ro = new ResizeObserver(() => v.resize());
      ro.observe(cv.current);
      const hide = () => { if (document.hidden) letGo(); /* 다른 앱으로 가면 '손 뗌'이 오지 않을 때가 있다 */ if (document.hidden && !v.a.winner) { v.paused = true; setMenu(true); keep.current?.save(); } }, gone = () => { keep.current?.save(); };
      document.addEventListener('visibilitychange', hide); window.addEventListener('pagehide', gone);
      undo = () => { off(); ro.disconnect(); document.removeEventListener('visibilitychange', hide); window.removeEventListener('pagehide', gone); v.stop(); };
      return v.start(() => live).then(() => { if (!live) return; if (!practice) keep.current = new Keeper(field, run?.id); if (run) { v.paused = true; setMenu(true); } setView(v); setStage('play'); sfx.startMusic(); }); // 이어서 하는 판은 멈춘 채로 열어 손을 준비할 틈을 준다
    }).catch(fail);
    return () => { live = false; undo(); sfx.stopMusic(); };
  }, [hero, level, practice, map, rule, run, gate]);

  const again = () => { if (keep.current) keep.current.drop(); else if (!practice) dropRun(); onAgain(); }, leave = () => { keep.current?.save(); onLeave(); }; // 나가면 남기고, 처음부터 다시 하면 버린다
  const giveUp = () => { const f = view?.a; if (!f || f.winner) return; f.winner = 'enemy'; f.b.outcome = 'defeat'; keep.current?.settle(); onGate(); }; // 포기한 관문은 진 것으로 친다
  const [shop, setShop] = useState(false), [board, setBoard] = useState(false), [book, setBook] = useState(false), [card, setCard] = useState<HeroSt | null>(null);
  const flipBoard = () => { sfx.ui(board ? 'back' : 'open'); setBoard(!board); setCard(null); };
  const pause = useCallback((on: boolean) => { if (view) view.paused = on; if (on) keep.current?.save(); setMenu(on); setBoard(false); setCard(null); sfx.ui(on ? 'open' : 'back'); }, [view]);
  const a = view?.a, pc = usePc();
  const flip = useCallback(() => { setCard(null); setShop((s) => { sfx.ui(s ? 'back' : 'open'); return !s; }); }, []), home = useCallback(() => { if (view?.goHome()) sfx.ui('confirm'); }, [view]);
  const open = useCallback((h: HeroSt) => { sfx.ui('open'); setBoard(false); setCard(h); }, []), shut = useCallback(() => { sfx.ui('back'); setCard(null); }, []);
  usePcPlay(view, { shop: flip, shopOpen: shop, pause, menu, home, board: setBoard, card: card ? shut : null });

  return (
    <div ref={box} className={`ar-match${gate ? ' gated' : ''}${pc ? ' pc' : ''}${guide?.now?.spot && !shop && !menu ? ` g-${guide.now.spot}` : ''}`} style={vars({ '--mini-h': `calc(var(--mini-w) * ${MAPS[practice ? drillMap(map) : map].h / MAP_W})` })}>
      <canvas ref={cv} className="ar-top" />
      <Show ms={300}>{stage === 'load' && <Cover gate={gate} rule={rule} map={practice ? drillMap(map) : map} hero={hero} team={team} practice={practice} pc={pc} />}</Show>
      {(stage === 'nogl' || stage === 'fail') && (
        <div className="ar-cover plain"><div><h1>{stage === 'nogl' ? '이 기기에서는 입체 화면을 쓸 수 없습니다' : '전장을 그리다가 멈췄습니다'}</h1>
          <p>{stage === 'nogl' ? '사파리나 크롬을 최신 판으로 올린 뒤 다시 열어 주세요.' : '다시 열면 대개 풀립니다. 되풀이되면 어떤 상황이었는지 알려 주세요.'}</p>
          <div className="ar-row">{stage === 'fail' && !practice && (run || keep.current) && <button className="ar-btn main" onClick={() => { if (!onBack()) onAgain(); }}>하던 판 이어하기</button>}{stage === 'fail' && !gate && <button className={`ar-btn${practice || !(run || keep.current) ? ' main' : ''}`} onClick={again}>처음부터 다시</button>}<button className="ar-btn" onClick={onLeave}>영웅 고르기로</button></div></div></div>
      )}
      {view && a && stage === 'play' && (
        <>
          <UltCut view={view} />
          <Stick key={`s${grip}`} view={view} />
          <TopBar a={a} onMenu={() => pause(true)} board={board} onBoard={flipBoard} />
          {a.gate && !a.winner && <GateBar a={a} tap={<BoardTap on={board} flip={flipBoard} mark />} />}
          <Show>{board && !shop && !menu && !a.winner && <ScoreBoard a={a} onHero={open} onClose={flipBoard} />}</Show>
          <Show>{card && !shop && !menu && !board && !a.winner && <HeroCard a={a} h={card} pick={setCard} onClose={shut} />}</Show>
          <Mini a={a} view={view} />
          <Allies a={a} view={view} />
          {!shop && !menu && !a.winner && (!a.drill || a.drill.mates) && <Signals a={a} pc={pc} view={view} />}
          {a.drill && !shop && <DrillPanel a={a} onAgain={onAgain} />}
          {guide && !shop && !menu && !board && !card && !a.winner && <GuideCard g={guide} pc={pc} view={view} onOff={() => setGuideNow(null)} />}
          <Low a={a} />
          <Me a={a} pc={pc} onShop={flip} onHome={home} />
          <Pad key={`p${grip}`} view={view} pc={pc} />
          {!pc && !shop && !menu && !a.winner && <Errand a={a} onShop={flip} onHome={home} />}
          {!shop && !menu && <Siege a={a} view={view} />}
          <Notes a={a} view={view} />
          {!card && <Dead h={a.heroes[0]} a={a} pc={pc} onFoe={open} />}
          <Show>{shop && !menu && !a.winner && <Shop a={a} pc={pc} onClose={() => { sfx.ui('back'); setShop(false); }} />}</Show>
          <Show>{menu && !a.winner && <Menu pc={pc} view={view} onBook={() => { sfx.ui('open'); setBook(true); }} back={a.b.time === from} onResume={() => pause(false)} onAgain={a.gate ? giveUp : again} onLeave={leave} />}</Show>
          {a.gate && a.winner && view.endedFor >= 0 && <GateEnd a={a} late={view.endedFor > 2.2} onDone={onGate} />}
          {!a.gate && a.winner && view.endedFor >= 0 && <Finale win={a.winner === 'player'} goal={goalMet(a)} />}
          {!a.gate && view.endedFor > 2.2 && <Result a={a} keeper={keep.current} onBook={() => { sfx.ui('open'); setBook(true); }} onAgain={onAgain} onLeave={onLeave} />}
          <Show>{book && <Records onClose={() => setBook(false)} />}</Show>
        </>
      )}
    </div>
  );
}

/** 불러오는 동안: 이번 판의 여섯 영웅, 이기는 법, 조작 요령 */
function Cover({ gate, map, rule, hero, team, practice, pc }: { gate?: GateRun; map: MapId; rule: RuleKey; hero: HeroKey; team: Array<{ k: HeroKey; foe: boolean; me: boolean }>; practice: boolean; pc: boolean }) {
  const tips = pc
    ? ['오른쪽 클릭이나 화살표로 걷고, 왼쪽 클릭이나 스페이스로 공격합니다.', `스킬은 Q, W, E, 궁극기는 R입니다. ${aimNote(mouseAim())}`, '귀환은 B, 상점은 P, 잠시 멈춤은 Esc입니다.']
    : ['화면 왼쪽을 끌면 걷고, 오른쪽 큰 단추로 공격합니다.', '스킬은 짧게 누르면 알아서 노리고, 누른 채 끌면 직접 겨눕니다.', '스킬이나 내 정보 칸의 병과 힘 이름을 꾹 누르면 설명이 나오고, 작은 지도를 누르면 그곳을 봅니다.'];
  const side = (foe: boolean) => <li className={foe ? 'them' : 'us'}><b>{foe ? '적군' : '아군'}</b>{team.filter((t) => t.foe === foe).map((t) => <span key={t.k} className={t.me ? 'me' : ''}><img src={face(t.k)} alt="" draggable={false} /><strong>{HEROES[t.k].name}{t.me ? ' (나)' : ''}</strong><small><Mark k={HEROES[t.k].cls} size={15} />{CLASSES[HEROES[t.k].cls].name}</small></span>)}</li>;
  return (
    <div className="ar-cover" style={vars({ '--hero': HEROES[hero].color })}>
      <img src={bust(hero)} alt="" />
      <section>
        <p className="ar-goal">{practice ? '연습 판입니다. 허수아비를 상대로 스킬과 아이템을 마음껏 시험해 보세요.' : gate ? <>{gate.n}관문. {GATES[planNow(gate).kind].goal}<small>{GATES[planNow(gate).kind].note}</small></> : <>{goalOf(map, rule)}{rule !== 'std' && !RULES[rule].kills && <small>{RULES[rule].name}. {RULES[rule].note}.</small>}</>}</p>
        {team.length > 0 && <ul className="ar-sides">{side(false)}{side(true)}</ul>}
        {team.some((t) => t.foe) && <dl className="ar-beware">{team.filter((t) => t.foe).map((t) => <div key={t.k}><dt>{HEROES[t.k].name}</dt><dd>{FOE_TIPS[t.k].watch}</dd></div>)}</dl>}
        <ol>{tips.map((t) => <li key={t}>{t}</li>)}</ol>
      </section>
      <div><h1>{HEROES[hero].name}</h1><p>{MAPS[map].mission.name} 불러오는 중</p><i /></div>
    </div>
  );
}

/** 왼손 조이스틱: 왼쪽 아무 데나 누른 자리가 중심이 된다 */
function Stick({ view }: { view: ArenaView }) {
  const [s, setS] = useState<{ x: number; y: number; dx: number; dy: number } | null>(null);
  const id = useRef<number | null>(null);
  const R = 62;
  useEffect(() => () => { view.stick = { x: 0, y: 0 }; }, [view]);
  // isPrimary: 화면에 다른 손가락이 없다. 그런데도 쥔 것으로 남아 있으면 '손 뗌'을 놓친 것이므로 새 손가락을 받는다
  const start = (e: PE<HTMLDivElement>) => { if ((id.current !== null && !e.isPrimary) || e.pointerType === 'mouse') return; // 마우스는 pc.ts 가 맡는다
    id.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId); setS({ x: e.clientX, y: e.clientY, dx: 0, dy: 0 }); };
  const move = (e: PE<HTMLDivElement>) => {
    if (e.pointerId !== id.current || !s) return;
    let { x, y } = s, dx = e.clientX - x, dy = e.clientY - y; const l = Math.hypot(dx, dy);
    // 손가락이 멀어지면 중심도 따라온다 (방향을 바로 뒤집을 수 있게)
    if (l > R * 1.5) { const k = (l - R * 1.5) / l; x += dx * k; y += dy * k; dx = e.clientX - x; dy = e.clientY - y; }
    const m = Math.hypot(dx, dy), k = m > R ? R / m : 1;
    view.stick = m < 9 ? { x: 0, y: 0 } : { x: dx / m, y: dy / m };
    setS({ x, y, dx: dx * k, dy: dy * k });
  };
  const end = (e: PE<HTMLDivElement>) => { if (e.pointerId !== id.current) return; id.current = null; view.stick = { x: 0, y: 0 }; setS(null); };
  return (
    <div className="ar-stick" onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
      <div className={`ar-ring${s ? ' on' : ''}`} style={s ? { left: s.x, top: s.y, bottom: 'auto' } : undefined}><i style={{ transform: `translate(${s?.dx ?? 0}px, ${s?.dy ?? 0}px)` }} /></div>
    </div>
  );
}

/** 꾹 누른 스킬의 설명. 피해는 지금 레벨과 아이템까지 셈한 값이다 */
function Tip({ a, h, slot, touch }: { a: ArenaState; h: HeroSt; slot: number; touch: boolean }) {
  const s = skillNow(a, h, slot);
  return (
    <div className="ar-tip" role="tooltip" style={vars({ '--hero': h.def.color })}>
      <h3>{s.name}{slot === 3 && <small>궁극기</small>}{!skillOpen(h, slot) && <small>레벨 {UNLOCK[slot]}에 열림</small>}</h3>
      <p>{s.desc}</p>
      <GrowTable a={a} h={h} i={slot} />
      <dl>
        <div><dt>쓰는 법</dt><dd>{AIM_WORD[s.aim]}</dd></div>
        {s.aim !== 'self' && <div><dt>거리</dt><dd>{s.range}</dd></div>}
      </dl>
      {touch && <p className="ar-tip-end">손을 떼면 닫힙니다. 이때 스킬은 나가지 않습니다.</p>}
    </div>
  );
}

/** 오른손: 공격 단추와 스킬 넷 */
/** 꾹 누르면 설명이 뜨기까지(ms). 쓸 수 있는 스킬은 겨누며 잠깐 망설이는 사이에 설명으로 바뀌어 안 나가는 일이 없게 더 기다린다 */
const TIP_WAIT = 400, TIP_READY = 650;
function Pad({ view, pc }: { view: ArenaView; pc: boolean }) {
  const a = view.a, h = a.heroes[0], u = bodyOf(a, h);
  const [aiming, setAiming] = useState<{ slot: number; id: number; x: number; y: number } | null>(null);
  const [tip, setTip] = useState<number | null>(null);
  const [bad, setBad] = useState(false), nix = useRef<HTMLDivElement>(null);
  // 손가락 하나가 누르고 있는 스킬. ready 면 떼는 순간 나간다
  const hold = useRef<{ slot: number; id: number; x: number; y: number; ready: boolean; told: boolean; timer: number; t: number } | null>(null);
  useEffect(() => () => { if (hold.current) { clearTimeout(hold.current.timer); view.aim = null; } view.pressAttack(false); }, [view]);
  const open = (i: number) => skillOpen(h, i);
  /** 지금 누르면 나가는가. 화면은 0.1초마다 그리므로 누르는 순간에 다시 본다 */
  const usable = (i: number) => !!bodyOf(a, h) && open(i) && h.cds[i] <= SOON && !castBlock(a, h, i);
  const press = (e: PE<HTMLButtonElement>, slot: number, ready: boolean) => {
    if (hold.current) { if (!e.isPrimary) return; clearTimeout(hold.current.timer); setTip(null); } // 앞의 '손 뗌'을 놓쳤으면 새로 쥔다
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = { slot, id: e.pointerId, x: e.clientX, y: e.clientY, ready, told: false, timer: 0, t: e.timeStamp };
    // 움직이지 않고 꾹 누르면 설명을 띄운다. 이때 떼면 스킬은 나가지 않는다
    p.timer = window.setTimeout(() => { p.told = true; setTip(slot); setAiming(null); view.aim = ready ? { slot, x: 0, y: 0, cancel: true } : null; }, ready ? TIP_READY : TIP_WAIT);
    hold.current = p;
    if (ready) { view.aim = { slot, x: 0, y: 0, cancel: false }; setAiming(p); }
  };
  const drag = (e: PE<HTMLButtonElement>) => {
    const p = hold.current;
    if (!p || e.pointerId !== p.id) return;
    let dx = (e.clientX - p.x) / 85, dy = (e.clientY - p.y) / 85; const l = Math.hypot(dx, dy);
    if (l * 85 > 14) { clearTimeout(p.timer); if (p.told) { p.told = false; setTip(null); if (p.ready) setAiming(p); } } else if (p.told) return;
    if (!p.ready) return;
    if (l > 1) { dx /= l; dy /= l; }
    // 취소 자리: 스킬 단추들 바로 위. 겨누는 거리(85)를 넘겨 끌었을 때만 듣는다
    const box = nix.current?.getBoundingClientRect();
    const cancel = !!box && overNix(box, e.clientX, e.clientY, l * 85);
    view.aim = { slot: p.slot, x: dx, y: dy, cancel }; setBad(cancel);
  };
  const drop = (e: PE<HTMLButtonElement>, keep: boolean) => {
    const p = hold.current;
    if (!p || e.pointerId !== p.id) return;
    clearTimeout(p.timer); hold.current = null;
    // 화면이 버벅여 설명이 늦게 뜬 경우: 실제로 짧게 눌렀으면 스킬을 쓴다
    if (p.told && e.timeStamp - p.t < (p.ready ? TIP_READY : TIP_WAIT) - 20) { p.told = false; if (view.aim) view.aim.cancel = false; }
    if (keep && p.ready && !p.told) view.release(); else { view.aim = null; if (keep && !p.ready && !p.told && open(p.slot) && h.cds[p.slot] <= SOON) view.tell(p.slot); } // 묶여 있을 때 눌렀으면 까닭을 띄운다
    setAiming(null); setTip(null); setBad(false);
  };
  return (
    <div className="ar-pad">
      <div ref={nix} className={`ar-cancel${aiming ? ' on' : ''}${bad ? ' hot' : ''}`} aria-hidden={!aiming}><svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg>취소</div>
      <PassiveSlot h={h.def} pc={pc} />
      {h.def.key === 'riko' && h.uid !== null && <HandStrip a={a} h={h} />}
      {tip !== null && <Tip a={a} h={h} slot={tip} touch={!pc} />}
      {h.def.skills.map((s, i) => {
        const cd = h.cds[i], ready = usable(i) && cd <= 0;
        return (
          <button key={s.id} className={`ar-skill s${i}${ready ? ' ready' : ''}${aiming?.slot === i ? ' hold' : ''}${open(i) && h.level === UNLOCK[i] && h.level > 1 && a.b.time - h.levelAt < 4 ? ' new' : ''}`} aria-label={s.name}
            onPointerDown={(e) => press(e, i, usable(i))}
            onPointerEnter={(e) => { if (e.pointerType === 'mouse' && !e.buttons) setTip(i); }} onPointerLeave={(e) => { if (e.pointerType === 'mouse' && !hold.current) setTip(null); }}
            onPointerMove={drag} onPointerUp={(e) => drop(e, true)} onPointerCancel={(e) => drop(e, false)}>
            <SkillIcon id={s.icon} size={ICON} />
            <kbd>{SKILL_KEYS[i]}</kbd><Pips h={h} i={i} />
            {view.clock - view.readyAt[i] < 0.7 && open(i) && <u key={view.readyAt[i]} />}
            {i === 1 && sieged(a, h) && cd <= 0 && <strong>풀기</strong>}
            {i === 2 && h.fold && a.b.time < h.fold.until && <strong>돌아가기</strong>}
            {i === 2 && gateOpen(a, h) && <strong>돌아가기 {Math.ceil(h.post.gate!.until - a.b.time)}</strong>}
            {i === 2 && canSwap(a, h) && <strong>바꾸기 {Math.ceil(doubleOf(a, h)!.until - a.b.time)}</strong>}
            {i === 0 && cd <= 0 && canRecall(a, h) && <strong>부르기 {Math.ceil(planted(a, h)!.until - a.b.time)}</strong>}
            {i === 0 && cd <= 0 && canThrow(a, h) && <strong>던지기 {Math.max(0, liftOf(a, h)!.until - a.b.time).toFixed(1)}</strong>}
            {i === 0 && cd <= 0 && canBlow(a, h) && <strong>터뜨리기 {Math.floor(blowNext(a, h) * 100 + 1e-6)}%</strong>}
            {i === 0 && cd <= 0 && canPoint(a, h) && <strong>세우기 {Math.ceil(dialOf(a, h)!.until - a.b.time)}</strong>}
            {s.id === 'sendflock' && open(i) && cd <= 0 && <strong>꽃 {Math.floor((h.errand.flock?.pollen ?? 0) * 100 + 1e-6)}%</strong>}
            {s.id === 'awardmedal' && open(i) && cd <= 0 && <strong>{h.muster.medals ? `훈장 ${h.muster.medals}` : `공 ${Math.floor(h.muster.merit * 100)}%`}</strong>}
            {s.id === 'starhang' && open(i) && cd <= 0 && <strong>별 {starsOf(a, h).length}/{STAR.max}</strong>}
            {s.id === 'toss' && open(i) && cd <= 0 && <strong>{FACES[h.rove.mask]}</strong>}
            {open(i) && h.level === UNLOCK[i] && h.level > 1 && a.b.time - h.levelAt < 4 && cd <= 0 && !sieged(a, h) && !h.fold && !h.post.gate && !h.orbit.twin && !h.rove.axe && s.id !== 'mask' && s.id !== 'awardmedal' && s.id !== 'sendflock' && s.id !== 'starhang' && <strong>새 스킬</strong>}
            {open(i) && cd > 0 && <><i style={{ background: `conic-gradient(transparent ${(1 - Math.min(1, cd / cdOf(a, h, i))) * 360}deg, rgba(8,10,12,0.62) 0)` }} /><b className={s.id === 'mask' ? 'up' : undefined}>{cd > 1 ? Math.ceil(cd) : Math.max(0.1, cd).toFixed(1)}</b></>}
            {s.id === 'mask' && open(i) && <strong>{FACES[nextFace(h)]}로</strong>}
            {!open(i) && <em>레벨 {UNLOCK[i]}</em>}
          </button>
        );
      })}
      <GradeMarks a={a} h={h} hide={!!aiming} pc={pc} />
      {/* disabled 를 쓰지 않는다: 누른 채 쓰러졌을 때 '손 뗌'을 놓칠 여지를 없앤다 (브라우저마다 꺼진 단추를 다르게 다룬다) */}
      <button className="ar-atk" aria-label="공격" aria-disabled={!u}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); view.pressAttack(true); }}
        onPointerUp={() => view.pressAttack(false)} onPointerCancel={() => view.pressAttack(false)} onLostPointerCapture={() => view.pressAttack(false)}>
        <svg viewBox="0 0 48 48" width="46" height="46" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M10 10l20 20M38 10L18 30M10 10h6M10 10v6M38 10h-6M38 10v6M26 34l8-8M22 34l-8-8M32 32l6 6M16 32l-6 6" /></svg>
        <kbd>스페이스</kbd>
      </button>
    </div>
  );
}

function TopBar({ a, onMenu, board, onBoard }: { a: ArenaState; onMenu: () => void; board: boolean; onBoard: () => void }) {
  // 판이 끝난 뒤에도 장면은 흐르지만, 시계는 끝난 그때에 멈춘다
  const end = useRef<number | null>(null); if (!a.winner) end.current = null; else end.current ??= a.b.time;
  const k = (s: string) => a.heroes.filter((h) => h.side === s).reduce((n, h) => n + h.kills, 0), goal = RULES[a.rule].kills ? ` / ${RULES[a.rule].kills}` : '';
  return (
    <>
      {!a.gate && <div className="ar-score">
        <BoardTap on={board} flip={onBoard} />
        <span className="us">아군 <b><Pop v={k('player')} up={0}>{k('player')}</Pop>{goal}</b><small>남은 포탑 {towersLeft(a, 'player')}</small></span>
        <span className={board ? 'sb-mid on' : 'sb-mid'}><time>{clock(end.current ?? a.b.time)}</time><BoardHint /></span>
        <span className="them"><small>남은 포탑 {towersLeft(a, 'enemy')}</small><b><Pop v={k('enemy')} up={0}>{k('enemy')}</Pop>{goal}</b> 적군</span>
      </div>}
      <button className="ar-menu" onClick={onMenu} aria-label="잠시 멈춤"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" /></svg><kbd>Esc</kbd></button>
    </>
  );
}

function Mini({ a, view }: { a: ArenaState; view: ArenaView }) {
  // 누르고 있는 동안 그 자리를 본다
  const look = (e: PE<HTMLCanvasElement>) => { const r = e.currentTarget.getBoundingClientRect(); view.glance = { x: (e.clientX - r.left) / r.width * MAP_W, y: (e.clientY - r.top) / r.height * MAP_H }; };
  const ref = useRef<HTMLCanvasElement>(null), W = 210, H = W * MAP_H / MAP_W; // 그리는 자리의 기준 크기. 실제 크기는 화면 너비를 따라 커진다 (arena.css --mini-w)
  useEffect(() => {
    const c = ref.current, g = c?.getContext('2d'); if (!c || !g) return;
    const d = 2 * (c.clientWidth || W) / W, cw = Math.round(W * d), ch = Math.round(H * d); if (c.width !== cw) { c.width = cw; c.height = ch; }
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
    const x = (v: number) => v / MAP_W * W, y = (v: number) => v / MAP_H * H;
    g.strokeStyle = 'rgba(214,208,192,0.16)'; g.lineWidth = 12; g.lineJoin = 'round'; g.beginPath();
    MAP.roads.forEach((_, r) => { for (let q = 250; q <= MAP_W - 250; q += 50) { const v = y(laneY(r, q)); if (q === 250) g.moveTo(x(q), v); else g.lineTo(x(q), v); } }); g.stroke();
    skywayMini(g, a, W, H); mirrorsMini(g, a, W, H);
    for (const q of BUSHES) { g.fillStyle = 'rgba(120,170,80,0.4)'; g.beginPath(); g.ellipse(x(q.x), y(q.y), x(q.rx), y(q.ry), 0, 0, 7); g.fill(); }
    g.imageSmoothingEnabled = true; g.drawImage(view.fog.mini, 0, 0, W, H); skywayMark(g, a, W, H); mirrorsMark(g, a, W, H);
    CAMPS.forEach((q, i) => { if (a.camps[i].left <= 0) return; g.fillStyle = '#e6c15a'; g.beginPath(); g.arc(x(q.pos.x), y(q.pos.y), q.kind === 'giant' ? 4.5 : 2.8, 0, 7); g.fill(); });
    for (const s of ['player', 'enemy'] as const) { g.beginPath(); g.arc(x(HAVEN_POS[s].x), y(HAVEN_POS[s].y), 4.5, 0, 7); g.lineWidth = 2; g.strokeStyle = s === 'player' ? '#9fe0c0' : '#ff9a7d'; g.stroke(); }
    for (const c2 of [a.cores.player, a.cores.enemy]) { g.fillStyle = c2.side === 'player' ? '#58b7ff' : '#ff6a4d'; g.fillRect(x(c2.pos.x) - 6, y(c2.pos.y) - 6, 12, 12); }
    for (const u of a.b.units) {
      const k = kindOf(a, u), col = u.side === 'player' ? '#58b7ff' : '#ff6a4d'; g.fillStyle = col;
      if (k === 'beast' || !seen(a, 'player', u)) continue;
      if (k === 'tower') { g.beginPath(); g.moveTo(x(u.pos.x), y(u.pos.y) - 7); g.lineTo(x(u.pos.x) + 6, y(u.pos.y) + 5); g.lineTo(x(u.pos.x) - 6, y(u.pos.y) + 5); g.fill(); }
      else if (k !== 'hero') g.fillRect(x(u.pos.x) - 1.2, y(u.pos.y) - 1.2, 2.4, 2.4);
    }
    // 관문: 차지할 자리와 적장
    if (a.gate?.pos) { g.beginPath(); g.arc(x(a.gate.pos.x), y(a.gate.pos.y), x(ZONE_R), 0, 7); g.lineWidth = 2; g.strokeStyle = a.gate.held === 'player' ? '#58b7ff' : a.gate.held === 'enemy' ? '#ff6a4d' : '#ffe08a'; g.stroke(); }
    if (a.gate?.chief !== undefined) { const u = bodyOf(a, a.heroes[a.gate.chief]); if (u && seen(a, 'player', u)) { g.beginPath(); g.arc(x(u.pos.x), y(u.pos.y), 8, 0, 7); g.lineWidth = 2; g.strokeStyle = '#ffe08a'; g.stroke(); } }
    // 신호를 보낸 자리
    if (a.order && a.b.time - a.order.at < (a.order.kind === 'here' && a.order.who.length ? SIGNALS.here.sec : 3) && a.order.until > a.order.at) { const w = (a.b.time * 1.4) % 1; g.beginPath(); g.arc(x(a.order.pos.x), y(a.order.pos.y), 4 + w * 12, 0, 7); g.lineWidth = 2; g.strokeStyle = `rgba(255,224,138,${1 - w})`; g.stroke(); }
    // 대턱 거수가 나오기 직전과 막 나왔을 때 그 자리를 알린다
    CAMPS.forEach((q, i) => { if (q.kind !== 'giant') return; const c = a.camps[i], left = c.at - a.b.time; if (!(c.left <= 0 && left <= CRAWL.warn && left > -1) && !a.b.units.some((u) => { const n = a.info.get(u.uid); return n?.camp === i && a.b.time - (n.crawl ?? -99) < 6; })) return; const w = (a.b.time * 1.6) % 1; g.beginPath(); g.arc(x(q.pos.x), y(q.pos.y), 5 + w * 12, 0, 7); g.lineWidth = 2.5; g.strokeStyle = `rgba(255,150,210,${1 - w})`; g.stroke(); });
    // 공격받는 우리 건물은 깜빡인다
    for (const u of [...a.b.units, a.cores.player]) { const k = kindOf(a, u); if (u.side !== 'player' || u.hp <= 0 || (k !== 'tower' && k !== 'core') || a.b.time - (u.hurtAt ?? -9) > 1.5) continue; const w = (a.b.time * 2.2) % 1; g.beginPath(); g.arc(x(u.pos.x), y(u.pos.y), 6 + w * 7, 0, 7); g.lineWidth = 2.5; g.strokeStyle = `rgba(255,96,70,${1 - w})`; g.stroke(); }
    for (const h of [...a.heroes].reverse()) {
      const u = bodyOf(a, h); if (!u || !seen(a, 'player', u)) continue;
      g.beginPath(); g.arc(x(u.pos.x), y(u.pos.y), h.me ? 5.5 : 4.5, 0, 7); g.fillStyle = h.me ? '#7be08a' : h.side === 'player' ? '#58b7ff' : '#ff6a4d'; g.fill();
      g.lineWidth = 1.5; g.strokeStyle = '#fff'; g.stroke();
    }
  });
  return <canvas ref={ref} className="ar-mini" aria-label="전장 지도" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); look(e); }} onPointerMove={(e) => { if (view.glance) look(e); }} onPointerUp={() => { view.glance = null; }} onPointerCancel={() => { view.glance = null; }} />;
}

/** 이름표가 비켜 설 칸과 단추 */
const PANES = '.ar-mini, .ar-allies, .ar-me, .ar-dead, .ar-pas, .ar-skill, .ar-atk, .ar-errand, .ar-sign > button, .ar-siege';
function Allies({ a, view }: { a: ArenaState; view: ArenaView }) {
  const el = useRef<HTMLUListElement>(null);
  // 화면에 놓인 칸과 단추의 자리를 전장에 알려, 이름표와 괴수 글이 그 밑에 깔리지 않게 한다. 단추는 손과 설정에 따라 자리가 바뀌므로 1초마다 다시 잰다
  useEffect(() => {
    const l = el.current!, home = l.closest('.ar-match') ?? l.parentElement!;
    const look = () => { const o = l.offsetParent?.getBoundingClientRect(), ox = o?.left ?? 0, oy = o?.top ?? 0; view.corner = [...home.querySelectorAll(PANES)].map((x) => x.getBoundingClientRect()).filter((r) => r.width > 4 && r.height > 4).map((r) => ({ x0: r.left - ox, y0: r.top - oy, x1: r.right - ox, y1: r.bottom - oy })); };
    look(); const t = setInterval(look, 1000), eye = new ResizeObserver(look); eye.observe(home); eye.observe(l); return () => { clearInterval(t); eye.disconnect(); view.corner = []; };
  }, [view]);
  return (
    <ul className="ar-allies" ref={el}>
      {a.heroes.filter((h) => h.side === 'player' && !h.me).map((h) => {
        const u = bodyOf(a, h), left = Math.ceil(h.respawnAt - a.b.time);
        return <li key={h.id} className={u ? '' : 'down'}><img src={face(h.def.key)} alt={h.def.name} draggable={false} /><b>{h.level}</b>{u ? <i><u style={{ width: `${u.hp / u.stats.maxHp * 100}%` }} /></i> : <em>{Math.max(0, left)}</em>}</li>;
      })}
    </ul>
  );
}

/** 우리 편 신호: 단추(손으로 할 때는 스킬 위, 자판으로 할 때는 초상 옆)를 누르면 다섯 가지가 펼쳐진다. 「여기로」는 지도나 땅에서 자리를 한 번 더 누른다 */
function Signals({ a, pc, view }: { a: ArenaState; pc: boolean; view: ArenaView }) {
  const [open, setOpen] = useState(false), wait = a.order && a.b.time - a.order.at < SIGNAL_CD;
  useEffect(() => { if (!open) return; const id = setTimeout(() => setOpen(false), 5000); return () => clearTimeout(id); }, [open]);
  const pointing = view.pointing; useEffect(() => { if (!pointing) return; const id = setTimeout(() => { view.pointing = false; }, 10000); return () => clearTimeout(id); }, [pointing, view]);
  useEffect(() => () => { view.pointing = false; }, [view]);
  const send = (e: PE<HTMLDivElement>) => {
    view.pointing = false; if (e.button === 2) return;
    const r = e.currentTarget.parentElement?.querySelector('.ar-mini')?.getBoundingClientRect(), on = r && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    const p = on ? { x: (e.clientX - r.left) / r.width * MAP_W, y: (e.clientY - r.top) / r.height * MAP_H } : view.worldAt({ x: e.clientX, y: e.clientY }); if (p) signal(a, 'here', p);
  };
  return (
    <>
    {pointing && <div className="ar-point" onPointerDown={send} onContextMenu={(e) => e.preventDefault()}><p>동료를 보낼 자리를 누르세요. 왼쪽 위 지도를 눌러도 됩니다. <button onPointerDown={(e) => e.stopPropagation()} onClick={() => { sfx.ui('back'); view.pointing = false; }}>그만두기</button></p></div>}
    <div className="ar-sign">
      <button className={open ? 'on' : ''} aria-expanded={open} disabled={!!wait} onClick={() => { sfx.ui(open ? 'back' : 'open'); setOpen(!open); }}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 10v4h3l6 4V6L7 10zM16.5 9a4 4 0 010 6M19 6.5a8 8 0 010 11" /></svg>신호</button>
      {open && <div role="group" aria-label="우리 편에게 보낼 신호">{SIGNAL_KEYS.map((k) => <button key={k} title={SIGNALS[k].note} onClick={() => { if (k === 'here') { sfx.ui('select'); view.pointing = true; } else signal(a, k); setOpen(false); }}>{SIGNALS[k].name}{pc && <kbd>{SIGNALS[k].key}</kbd>}</button>)}</div>}
    </div>
    </>
  );
}

/** 손으로 할 때 엄지 곁에 두는 단추 하나. 싸움터에서는 귀환, 살 수 있는 곳(쉼터)이나 쓰러져 있을 때는 상점이 된다 */
function Errand({ a, onShop, onHome }: { a: ArenaState; onShop: () => void; onHome: () => void }) {
  const h = a.heroes[0], u = bodyOf(a, h), open = canShop(a, h) && (!u || atFountain(a, h)), rich = !!buyable(a, h);
  if (!open && !u) return null;
  return (
    <button className={`ar-errand${open ? ' shop' : ''}${rich ? ' rich' : ''}${h.recallAt ? ' go' : ''}${!open && coachOn() && homeWise(a, h) ? ' need' : ''}`} aria-label={open ? '상점' : '귀환'} onClick={open ? onShop : onHome}>
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={open ? 'M5 8h14l-1 12H6L5 8zM9 10V7a3 3 0 016 0v3' : 'M4 11l8-7 8 7M6 10v10h12V10M10 20v-6h4v6'} /></svg>
      {h.recallAt ? `${Math.ceil(h.recallAt - a.b.time)}초` : open ? '상점' : '귀환'}
    </button>
  );
}

/** 적 포탑이나 본진이 내 사거리에 들어오면 뜨는 단추 (siege.ts). 누르면 손을 떼도 그 건물만 친다 */
function Siege({ a, view }: { a: ArenaState; view: ArenaView }) {
  const t = view.work; if (!t || a.winner || !bodyOf(a, a.heroes[0])) return null;
  const name = kindOf(a, t) === 'core' ? '본진' : '포탑';
  return (
    <button className={`ar-siege${view.siege ? ' on' : ''}`} aria-pressed={view.siege} aria-label={`${name}부터 치기`} onPointerDown={() => { sfx.ui('select'); view.pressSiege(); }}>
      <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M7 4v3h2V5h2v2h2V5h2v2h2V4M7 7l1 4h8l1-4M8.5 11L7 20h10l-1.5-9M10.5 20v-4h3v4" /></svg>
      {view.siege ? '치는 중' : name}<kbd>T</kbd>
    </button>
  );
}

function Feed({ a }: { a: ArenaState }) {
  return <ul className="ar-feed" aria-live="polite">{a.feed.slice(-3).map((f) => <li key={f.key} className={`${f.side ?? ''}${f.big ? ' big' : ''}`}>{f.text}</li>)}</ul>;
}

const BUFF = { shell: { icon: 'ar_carapace', word: '방어 강화' }, acid: { icon: 'urs_acidBog', word: '공격 강화' }, giant: { icon: 'ksh_rend', word: '거수의 힘' } } as const;

/** 내 영웅: 체력·경험치·얻은 힘·골드·가진 아이템·상점·귀환 */
function Me({ a, pc, onShop, onHome }: { a: ArenaState; pc: boolean; onShop: () => void; onHome: () => void }) {
  const h = a.heroes[0], u = bodyOf(a, h), max = h.level >= MAX_LEVEL, now = a.b.time;
  const last = useRef(0); if (u) last.current = u.stats.maxHp; // 쓰러져 있는 동안에도 최대 체력은 보인다
  const hp = u ? Math.ceil(u.hp) : 0, full = u?.stats.maxHp ?? (last.current || heroHp(h));
  const rich = !!buyable(a, h), open = canShop(a, h);
  const buffs = (Object.keys(BUFF) as Array<keyof typeof BUFF>).filter((k) => h.buffs[k] > now);
  const [hint, hintOn] = useHint<'own' | keyof typeof BUFF>(), on = classOn(a, h), trait = CLASSES[h.def.cls].trait;
  const shown = hint && (hint.k === 'own' || buffs.includes(hint.k)) ? hint : null;
  return (
    <div className="ar-me" style={vars({ '--hero': h.def.color })}>
      {shown && <Lore h={h} what={shown.k} on={on} left={shown.k === 'own' ? 0 : Math.ceil(h.buffs[shown.k] - now)} up={buffs.length > 0} end={pc ? '' : shown.pin ? '다른 곳을 누르면 닫힙니다.' : '손을 떼면 닫힙니다.'} />}
      {buffs.length > 0 && <ul className="ar-buffs">{buffs.map((k) => <li key={k}><button aria-label={`${BUFF[k].word}, ${BEASTS[k].buff}`} {...hintOn(k)}><SkillIcon id={BUFF[k].icon} size={30} /><span>{BUFF[k].word} <b>{Math.ceil(h.buffs[k] - now)}초</b></span></button></li>)}</ul>}
      <Spoils a={a} />
      <Crossing a={a} />
      <DuskBar a={a} />
      {h.level > 1 && now - h.levelAt < 0.6 && <u key={h.level} className="ar-lvup" />}
      <img src={face(h.def.key)} alt={h.def.name} draggable={false} />
      <div className="ar-bars">
        <p><b><Pop v={h.level} up={0}>레벨 {h.level}</Pop><button className={on ? 'ar-trait on' : 'ar-trait'} aria-label={`${trait} 설명 보기. 지금 ${on ? '켜짐' : '꺼짐'}`} style={vars({ '--k': CLASSES[h.def.cls].color })} {...hintOn('own')}><span><Mark k={h.def.cls} size={15} />{trait}</span></button></b><span className="ar-kda" aria-label={`처치 ${h.kills}, 쓰러짐 ${h.deaths}, 도움 ${h.assists}`}><small>처치</small><Pop v={h.kills} up={0}>{h.kills}</Pop><small>쓰러짐</small>{h.deaths}<small>도움</small><Pop v={h.assists} up={0}>{h.assists}</Pop></span></p>
        <div className={now - (u?.hurtAt ?? -9) < 0.35 ? 'hp hit' : 'hp'} data-low={u && hp < full * LOW ? '' : undefined}><s style={{ transform: `scaleX(${hp / full})` }} /><i style={{ transform: `scaleX(${hp / full})` }} /><span><Pop v={hp} down={full * 0.05}>{hp} / {Math.round(full)}</Pop></span></div>
        <div className="xp"><i style={{ transform: `scaleX(${max ? 1 : h.xp / xpNeed(h.level)})` }} /></div>
        <div className="ar-bag">{Array.from({ length: SLOTS }, (_, k) => <span key={k}>{h.items[k] && <SkillIcon key={h.items[k]} id={itemById.get(h.items[k])!.icon} size={ICON} />}</span>)}</div>
      </div>
      <div className="ar-act">
        <button className={rich ? (open ? 'can' : 'want') : ''} onClick={onShop}><span>상점 <kbd>P</kbd></span><small><Pop v={h.gold} up={24}>{Math.floor(h.gold)} 골드</Pop></small></button>
        {pc && <button className={coachOn() && homeWise(a, h) ? 'need' : undefined} disabled={!u || atFountain(a, h)} onClick={onHome}><span>귀환 <kbd>B</kbd></span><small>{h.recallAt ? `${Math.ceil(h.recallAt - now)}초` : rich && !open ? '돌아가서 사기' : '5초'}</small></button>}
      </div>
    </div>
  );
}

/** 내 영웅이 늘 지닌 힘(병과의 힘과 영웅의 힘), 또는 괴수를 쓰러뜨려 얻은 힘의 설명. 글은 영웅 고르기 화면과 같다 */
function Lore({ h, what, on, left, up, end }: { h: HeroSt; what: 'own' | keyof typeof BUFF; on: boolean; left: number; up: boolean; end: string }) {
  const c = CLASSES[h.def.cls], own = passiveOf(h.def);
  return (
    <div className={`ar-tip ar-lore${up ? ' up' : ''}`} role="tooltip" style={vars({ '--hero': h.def.color, '--k': c.color })}>
      {what === 'own' ? <>
        <h3><Mark k={h.def.cls} size={20} />{c.trait}<small>{c.name}의 고유한 힘</small><em className={on ? 'on' : ''}>{on ? '지금 켜짐' : '지금 꺼짐'}</em></h3>
        <p>{c.desc} 힘이 켜지면 이름이 병과 색으로 밝아집니다.</p>
        <h3>{own.name}<small>{own.named ? `${h.def.name}의 고유한 힘` : '영웅 소개'}</small></h3>
        <p>{own.text}</p>
      </> : <>
        <h3>{BUFF[what].word}<small>{left}초 남음</small></h3>
        <p>{josa(BEASTS[what].name, '을/를')} 쓰러뜨려 얻은 힘입니다. {BEASTS[what].buff}.</p>
      </>}
      {end && <p className="ar-tip-end">{end}</p>}
    </div>
  );
}

/** 체력이 얼마 안 남으면 가장자리가 붉어진다 */
function Low({ a }: { a: ArenaState }) {
  const u = bodyOf(a, a.heroes[0]), r = u ? u.hp / u.stats.maxHp : 1;
  return <div className="ar-low" style={{ opacity: lowGlow(r) }} />;
}

/** 화면 위쪽에 크게 띄우는 알림: 눈앞의 궁극기와 처치. 한 번에 둘까지. 궁극기 컷신을 켜 두면 궁극기는 컷신이, 꺼 두면 내 것은 큰 글자가 대신 알린다 */
function Calls({ a }: { a: ArenaState }) {
  const F = ({ h }: { h: HeroSt }) => <img className={h.side === 'player' ? 'us' : 'them'} src={face(h.def.key)} alt={h.def.name} />;
  return <div className="ar-calls" aria-live="polite">{a.calls.filter((c) => c.kind !== 'ult' || (!ultCut() && !a.heroes[c.hero].me)).slice(-2).map((c) => { const h = a.heroes[c.hero], o = c.other === undefined ? null : a.heroes[c.other]; return (
    <div key={c.key} className={`${c.kind} ${h.side === 'player' ? 'us' : 'them'}`} style={vars({ '--hero': h.def.color })}><F h={h} /><p><small>{c.kind === 'ult' ? `${h.def.name} 궁극기` : `${h.def.name} → ${o!.def.name}`}</small><b>{c.text}</b></p>{o && <F h={o} />}</div>); })}</div>;
}

/** 위쪽 가운데 알림들. 크기가 바뀔 때마다 놓인 자리를 화면에 알려 영웅 이름표가 밑에 깔리지 않게 한다 */
function Notes({ a, view }: { a: ArenaState; view: ArenaView }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const d = el.current!, eye = new ResizeObserver(() => { const w = d.offsetWidth / 2, x = d.offsetLeft, y = d.offsetTop, h = d.offsetHeight; view.note = h > 4 ? { x0: x - w, x1: x + w, y0: y, y1: y + h } : null; });
    eye.observe(d); return () => { eye.disconnect(); view.note = null; };
  }, [view]);
  return <div className="ar-notes" ref={el}><Feed a={a} /><Calls a={a} /></div>;
}

/** 영웅이 아닌 것에 쓰러졌을 때의 그림: 포탑은 작은 지도처럼 세모, 본진은 네모, 나머지는 마름모 */
const Foe = ({ name }: { name: string }) => <i><svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true"><path fill="#ff6a4d" d={/본진|나이트폴/.test(name) ? 'M8 8h16v16H8z' : /포탑/.test(name) ? 'M16 6l10 19H6z' : 'M16 6l9 10-9 10-9-10z'} /></svg></i>;

function Dead({ h, a, pc, onFoe }: { h: HeroSt; a: ArenaState; pc: boolean; /** 나를 쓰러뜨린 영웅의 카드를 연다 */ onFoe: (h: HeroSt) => void }) {
  if (h.uid !== null || a.winner) return null;
  const list = deathReport(h).slice(0, 4), all = list.reduce((n, x) => n + x.dmg, 0) || 1, blow = lastBlow(a, h), foe = lastFoe(a, h);
  return <div className="ar-dead">{blow && <h3>{blow}</h3>}<p><b>{Math.max(0, Math.ceil(h.respawnAt - a.b.time))}</b><span>초 뒤 {a.drill ? '허수아비 앞에서' : '본진 쉼터에서'} 다시 나옵니다. {pc ? '화살표나 마우스로 끌면' : '왼쪽을 끌면'} 전장을 둘러봅니다</span></p>
    {list.length > 0 && <small>쓰러지기 전 10초 동안 받은 피해</small>}{list.length > 0 && <ul>{list.map((x) => <li key={x.name}>{x.who === null ? <Foe name={x.name} /> : <img src={face(a.heroes[x.who].def.key)} alt="" />}<span>{x.who === null ? x.name : a.heroes[x.who].def.name}<small>{x.parts}</small></span><em><u style={{ width: `${x.dmg / all * 100}%` }} /></em><b>{x.dmg}</b></li>)}</ul>}
    {foe && <button className="hc-ask" onClick={() => onFoe(foe)}><span>{FOE_TIPS[foe.def.key].watch}</span><u>상대하는 법</u></button>}</div>;
}

/** 효과음과 음악 크기, 모두 끄기 */
function Volume() {
  const [p, set] = useState(sfx.prefs);
  const put = (v: Partial<typeof p>) => { sfx.setPrefs(v); set({ ...sfx.prefs }); };
  const bar = (k: 'sfx' | 'music', name: string) => (
    <label className="ar-vol"><span>{name}</span><input type="range" min="0" max="1" step="0.05" value={p[k]} disabled={p.muted} onChange={(e) => put({ [k]: Number(e.target.value) })} onPointerUp={() => { if (k === 'sfx') sfx.ui('select'); }} /><b>{Math.round(p[k] * 100)}</b></label>
  );
  return <>{bar('sfx', '효과음')}{bar('music', '음악')}<button className="ar-btn" onClick={() => put({ muted: !p.muted })}>소리 {p.muted ? '켜기' : '모두 끄기'}</button></>;
}

/** 컴퓨터 글쇠 안내 */
const Keys = () => <dl className="ar-keys">{KEY_HELP.map(([n, k]) => <div key={n}><dt>{n}</dt><dd>{k}</dd></div>)}</dl>;
/** 손가락 조작 안내 */
const TOUCH_HELP: Array<[string, string]> = [['걷기', '화면 왼쪽 끌기'], ['공격', '오른쪽 큰 단추'], ['포탑부터 치기', '포탑 곁에서 포탑 단추 누르기'], ['스킬', '짧게 누르기, 끌어서 겨누기'], ['조준 취소', '스킬 위쪽 취소로 끌기'], ['귀환과 상점', '스킬 왼쪽 단추 누르기'], ['스킬 설명', '스킬 꾹 누르기'], ['스킬 강화', '스킬 곁 + 단추 누르기'], ['패시브 설명', '스킬 곁 네모 칸 누르기'], ['병과 힘 설명', '내 정보 칸의 힘 이름 누르기'], ['동료에게 신호', '스킬 위쪽 신호 누르기'], ['지도 보기', '작은 지도 누르기'], ['점수판', '위쪽 점수 칸 누르기'], ['적 영웅 알아보기', '점수판에서 영웅 누르기']];
const Touches = () => <dl className="ar-keys">{TOUCH_HELP.map(([n, k]) => <div key={n}><dt>{n}</dt><dd>{k}</dd></div>)}</dl>;

const TABS = [['set', '설정과 조작'], ['hero', '내 영웅'], ['foe', '적 알기'], ['words', '낱말 풀이']] as const;

function Menu({ pc, view, back, onBook, onResume, onAgain, onLeave }: { pc: boolean; /** 전적 창을 연다 */ onBook: () => void; view: ArenaView; /** 되살린 판을 막 열었다 */ back: boolean; onResume: () => void; onAgain: () => void; onLeave: () => void }) {
  const [sight, setSight] = useState<Sight>(savedSight);
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('set');
  const [aim, setAim] = useState(mouseAim);
  const h = view.a.heroes[0], d = h.def;
  return (
    <div className="ar-modal"><div className="ar-pause" role="dialog" aria-label="잠시 멈춤" style={vars({ '--hero': d.color })}>
      <h2>{back ? `하던 판을 ${clock(view.a.b.time)}부터 이어 합니다` : '잠시 멈춤'}</h2>
      <div className="ar-tabs" role="tablist">{TABS.map(([k, n]) => <button key={k} role="tab" aria-selected={k === tab} className={k === tab ? 'on' : ''} onClick={() => { sfx.ui('select'); setTab(k); }}>{n}</button>)}</div>
      <div className="ar-pane" role="tabpanel">
        {tab === 'set' && <div className="ar-set">
          <div>
            <div className="ar-sight" role="radiogroup" aria-label="시야"><span>시야</span>{(Object.keys(SIGHTS) as Sight[]).map((s) => <button key={s} role="radio" aria-checked={s === sight} className={s === sight ? 'on' : ''} onClick={() => { sfx.ui('select'); setSight(s); view.setSight(s); }}>{SIGHTS[s].name}</button>)}</div>
            <Volume />
            <GradeSetting h={h} />
            <BuySetting h={h} />
            <CoachSetting />
          </div>
          <div>
            {pc ? <><Keys /><AimSwitch on={aim} set={setAim} /></> : <Touches />}
            <CutSwitch />
          </div>
          <SyncRow />
        </div>}
        {tab === 'hero' && <>
          {view.a.gate && view.a.gate.boons.length > 0 && <><h3>지닌 축복</h3><Boons list={view.a.gate.boons} /></>}
          <HeroPowers d={d} mine={h} />
        </>}
        {tab === 'foe' && <FoeBook a={view.a} first={h.uid === null ? lastFoe(view.a, h) : null} />}
        {tab === 'words' && <>
          <h3>전장의 이름 옆에 뜨는 글자</h3>
          <dl className="ar-words">{sortWords(WORDS, Object.values(HEROES).map((x) => x.name), view.a.heroes.map((x) => x.def.name)).map(([w, t]) => <div key={w}><dt>{w}</dt><dd>{t}</dd></div>)}</dl>
          <h3>병과마다 지닌 힘</h3>
          <dl className="ar-words">{CLASS_KEYS.map((k) => <div key={k}><dt><Mark k={k} size={15} />{CLASSES[k].trait}<small>{CLASSES[k].name}</small></dt><dd>{CLASSES[k].desc}</dd></div>)}</dl>
          <h3>괴수를 쓰러뜨리면 얻는 힘</h3>
          <dl className="ar-words three">{(Object.keys(BUFF) as Array<keyof typeof BUFF>).map((k) => <div key={k}><dt>{BUFF[k].word}<small>{BEASTS[k].name}, {BEASTS[k].lasts}초</small></dt><dd>{BEASTS[k].buff}</dd></div>)}</dl>
        </>}
      </div>
      <div className="ar-row"><button className="ar-btn main" onClick={onResume}>계속하기</button><button className="ar-btn" onClick={onBook}><LogMark size={20} />전적</button>{view.a.gate ? <Sure className="ar-btn" label="이 관문 포기하기" ask="정말 포기할까요? 진 것으로 칩니다" onYes={onAgain} /> : <Sure className="ar-btn" label="처음부터 다시" ask="정말 처음부터 다시 할까요?" onYes={onAgain} />}<Sure className="ar-btn" label="영웅 고르기로 나가기" ask={view.a.drill ? '정말 나갈까요? 이 판은 사라집니다' : '나갈까요? 나중에 이어할 수 있습니다'} onYes={onLeave} /></div>
    </div></div>
  );
}

function Result({ a, keeper, onBook, onAgain, onLeave }: { a: ArenaState; keeper: Keeper | null; onBook: () => void; onAgain: () => void; onLeave: () => void }) {
  const win = a.winner === 'player';
  const [saved, setSaved] = useState(''), [told, tell] = useState(''), [won, setWon] = useState<{ before: ArenaLog[]; log: ArenaLog } | null>(null);
  const calm = useCalm(), done = useRef(false), look = a.tape?.out, [tab, setTab] = useState<'look' | 'score'>(look ? 'look' : 'score');
  useEffect(() => {
    if (done.current || a.heroes[0].ai || a.drill) return; // 컴퓨터가 대신 둔 시험판은 적지 않는다
    done.current = true;
    const end = keeper?.settle(); if (!end) return; // 전적은 승패가 갈린 순간 이미 적었다 (resume.ts)
    const { before, log } = end;
    if (!end.ok) { setSaved(end.again ? '다른 창에서 이어 한 판이라 전적에 적지 않았습니다.' : '전적을 저장하지 못했습니다.'); return; }
    setSaved('전적을 저장했습니다.'); setWon({ before, log });
    void syncArena().then((r) => { if (r === 'ok') setSaved('전적을 저장하고 다른 기기와 맞췄습니다.'); else if (r === 'error') setSaved('전적은 이 기기에 저장했습니다. 다른 기기와는 다음에 다시 맞춥니다.'); });
  }, [a, keeper]);
  const row = (h: HeroSt) => <tr key={h.id} className={h.me ? 'me' : ''}><td><div className="ar-who"><img src={face(h.def.key)} alt="" /><span>{h.def.name}{h.me ? ' (나)' : ''}</span><span className="ar-bag">{h.items.map((x, k) => <span key={k}><SkillIcon id={itemById.get(x)!.icon} size={ICON} /></span>)}</span></div></td><td><Count to={h.level} /></td><td><Count to={h.kills} /> / <Count to={h.deaths} /> / <Count to={h.assists} /></td><td><Count to={h.cs} /></td><td><Count to={Math.round(h.dealt)} /></td><td><Count to={Math.round(h.taken)} /></td></tr>;
  const head = (t: string) => <tr><th>{t}</th><th>레벨</th><th>처치 / 쓰러짐 / 도움</th><th>병사</th><th>영웅에게 준 피해</th><th>받은 피해</th></tr>;
  return (
    <div className="ar-modal"><div className="ar-result" role="dialog" aria-label="결과">
      <h2 className={win ? 'win' : 'lose'}>{win ? '승리' : '패배'}</h2>
      <p>{goalMet(a) ? `${win ? '우리 편' : '적'}이 먼저 ${goalMet(a)}번 쓰러뜨렸습니다.` : win ? '나이트폴을 무너뜨렸습니다.' : '데이브레이크가 무너졌습니다.'} {ARENA_MISSION.name}, {a.rule !== 'std' ? `${RULES[a.rule].name}, ` : ''}{LEVELS[a.level].name}, 걸린 시간 <Count to={won?.log.t ?? Math.floor(a.b.time)} say={clock} /></p>
      {won && <Gain before={won.before} log={won.log} />}
      {look && <div className="ar-tabs rv-tabs" role="tablist">{([['look', '돌아보기'], ['score', '점수']] as const).map(([k, n]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => { sfx.ui('select'); setTab(k); }}>{n}</button>)}</div>}
      {look && tab === 'look' ? <ReviewView r={look} map={ARENA_MISSION.id} /> : <table><thead>{head('아군')}</thead><tbody>{a.heroes.filter((h) => h.side === 'player').map(row)}</tbody><thead>{head('적군')}</thead><tbody className="them">{a.heroes.filter((h) => h.side === 'enemy').map(row)}</tbody></table>}
      <div className={`ar-row ${calm}`}><span className="ar-saved" role="status">{told || saved}</span>{a.diary && <DiaryCopy text={() => diaryText(a)} say={tell} />}<button className="ar-btn" onClick={onBook}><LogMark size={20} />전적</button><button className="ar-btn main" onClick={onAgain}>같은 영웅으로 다시</button><button className="ar-btn" onClick={onLeave}>영웅 고르기</button></div>
    </div></div>
  );
}
