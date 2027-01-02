/**
 * 하단 독의 사령관 고유 장치 버튼. 사령관마다 생김새와 동작이 다르다.
 *  발키리   : 강하 지점 — 누르고 지도를 찍으면 신호기 설치
 *  아이언클레드: 공성 전개/해제 — 선택한 공성 병종을 고정 포대로
 *  로건        : 성채 주포 — 충전 막대, 다 차면 조준 사격
 *  셀린        : 생체량 변이 — 생체량 막대, 다 차면 구역을 골라 변이
 *  베일        : 위상 관문 — 충전 막대, 다 차면 전선 관문을 세우거나 옮김
 *  리엔        : 잔향 분신 — 충전 막대, 다 차면 구역을 골라 분신을 불러냄
 *  헬리아      : 집광 렌즈 — 충전 막대, 다 차면 빛의 원을 옮김
 *  그리트      : 재조립 — 충전 막대 + 잔해 수, 다 차면 구역을 골라 잔해를 다시 세움
 *  이온        : 위상 돌진 — 충전 막대, 다 차면 이온 곁 한 곳을 골라 건너뜀
 *  아스테르    : 트와일라잇 동력 — 동력 막대, 누르면 위쪽 띠에서 지원(포격·보급·방어막)을 고르고 지도를 찍음
 *  오연        : 흐느끼는 종 — 충전이 차면 종을 세우고, 아니면 세운 종을 울림
 *  아우레아    : 천칭 — 왼쪽(받은 피해)·오른쪽(준 피해) 접시 두 막대, 가득 찬 접시를 눌러 비움
 *  에반        : 결정화 연쇄 — 충전 막대, 다 차면 눌러(조준 없음) 잠식된 적을 모두 터뜨림
 *  실라        : 번개 그물 — 충전 막대, 다 차면 눌러(조준 없음) 6초 동안 모든 신경 실을 번개로 바꿈
 *  케흐트      : 탈피 — 탈피 칸 둘(모아 둔 수) · 다음 탈피까지 충전 막대 · 지도 위 허물 수, 누른 뒤 다친 병력이 모인 곳을 누름
 *  루엔        : 씨앗 심기 — 씨앗 칸 둘(모아 둔 수) · 다음 씨앗까지 충전 막대 · 식물 수, 누른 뒤 심을 곳을 누름
 *  그리다      : 눈사태 — 눈덩이 칸 둘(모아 둔 수) · 다음 눈덩이까지 충전 막대, 누른 뒤 굴릴 쪽을 누름
 *  세실리아    : 거울판 — 거울판 칸 둘(모아 둔 수) · 다음 거울판까지 충전 막대 · 서 있는 수, 누른 뒤 세울 곳을 누름
 *  야누        : 층 바꾸기 — 충전 막대 · 왼쪽 위 지금 층(빛/그늘) 표시, 다 차면 눌러(조준 없음) 내 쌍둥이 병력 모두 층을 바꿈
 *  포르낙스    : 별의 용광로 — 모은 별 조각 수 · 다음 벼림 값 막대, 누른 뒤 벼릴 내 병력을 누름. 길게 누르면 알아서 골라 벼림
 *  카논        : 판결 기입 — 판결 칸 둘(모아 둔 판결 수) · 다음 판결까지 충전 막대, 누른 뒤 판결을 쓸 적을 누름
 *  로코        : 선로 깔기 — 충전 막대 · 선로 남은 시간, 다 차면 두 점을 골라 선로를 깔고 무장 열차를 달리게 함
 *  볼코바      : 집결 — 충전 막대 · 드론 수, 다 차면 아군 곁 한 곳을 골라 드론을 모아 구조체로. 모여 있는 동안은 남은 시간
 */
import { ACT_LABEL, AIM_LABEL, writOf, writOpen, writRecharge, writStack, writWait } from '../engine/writ';
import { endDot } from './endDot';
import { doctrineNote } from './doctrineText';
import type { CSSProperties } from 'react';
import { commanderById, unitById } from '../data/registry';
import { HoldButton } from './HoldButton';
import { paintedIcon } from './SkillIcon';
import { vlDoctrine } from '../engine/veilDoc';
import { lxDoctrine } from '../engine/lennoxDoc';
import { fortOn, sanctumAlwaysCharges } from '../engine/linneaDoc';
import { echButtonSub, echRaiseMech } from '../engine/echoDoc';
import { oyBellMech, oyDoctrine } from '../engine/oyeonDoc';
import { duelLabel } from '../engine/veloDoc';
import { helDoctrine } from '../engine/heliaDoc';
import { noxDoctrine } from '../engine/noxDoc';
import { fxDoctrine } from '../engine/fornaxDoc';
import { rechargeSeconds, SHIP_ACTIONS, SHIP_LABEL, setShipPick, shipOf, shipPickOf, activeBlizzard, activeEclipse, activeHunt, activeSanctum, activeSpring, activeFurnace, liveNests, mechanicOf, raisedUnits, siegeSummary, overdriveOf, suitHero, useOverdrive, duelOf, useDuel } from '../engine/mechanics';
import type { BattleState, CardKind } from '../engine/types';
import { josa } from '../engine/josa';
import { brawlHero, brawlOf, useGrab } from '../engine/brawl';
import { airCenter, grabbable, grabGain, grabGiant, liveTanker, useScrapGrab, useTanker } from '../engine/airSalvage';
import { engineersOf, fieldBatteries, fieldSite } from '../engine/field';
import { liveMouths } from '../engine/deep';
import { liveBells, readyBells, ringAll } from '../engine/bell';
import { liveStakes } from '../engine/stake';
import { pansOf, releaseScales } from '../engine/aurea';
import type { BattleCtx } from '../engine/combat';
import { exitLocked, trapStatus } from '../engine/rift';
import { corrodedFoes, releaseChain, totalCorrode } from '../engine/corrode';
import { NERVE_REACH, edgeCount, netOn, releaseNet } from '../engine/nerve';
import { paceOf } from '../engine/tonicaDoc';
import { droneCount, swarmUnit } from '../engine/drones';
import { trackOf, trainOf } from '../engine/railway';
import { verdictCharges } from '../engine/verdict';
import { autoForge, autoForgeTarget, forgeCostOf, shardsOf } from '../engine/forge';
import { mainLayer, swappable, useShift, worldsOf } from '../engine/janu';
import { ballsOf, snowCharges } from '../engine/avalanche';
import { liveHusks, shedCharges } from '../engine/shed';
import { mirrorCharges, platesOf } from '../engine/mirror';
import { ventCharges, ventReady, ventsOf } from '../engine/vents';
import { sleepers, songCharges } from '../engine/dreams';
import { dialCharges, dialOf } from '../engine/sundial';
import { gravCharges, heldOf } from '../engine/weight';
import { medalCount } from '../engine/medal';
import { wayCharges } from '../engine/pilgrim';
import { msDocOf, swapsLeft } from '../engine/swap';
import { notesOf, studyPower } from '../engine/study';
import { phalanxOf } from '../engine/phalanx';
import { BIG_OF, GREAT, isBig, MERGE, plDocOf } from '../engine/pour';
import { freeArmors, vcDocOf, wornAttack, wornCount } from '../engine/wear';
import { bedCount, coldOf, wakeBoost, wakeHp } from '../engine/coldRoom';
import { heardName, lastHeard, mimicPower } from '../engine/mimic';
import { rodsOf } from '../engine/rod';
import { dashOf, dashSec, stopDamage, useDash } from '../engine/dash';
import { auroraCharges } from '../engine/aurora';
import { axeOut, axeSet, recallAxe, recallCount, sgDocOf } from '../engine/axes';
import { MASK_COLOR, MASK_NAME, changeMask, maskOf, muDocOf, nextFace, wornMul } from '../engine/masks';
import { deadeyeOpen, deadeyeReady, deadeyeShots, kyDocOf } from '../engine/bounty';
import { flockFill, flocksOf } from '../engine/flock';
import { maxStars, starCharges, starPower, starsOf } from '../engine/stars';
import { plantsOf, seedCharges } from '../engine/garden';
import { mtaDocOf, pushWall, wallOf } from '../engine/bulkhead';
import { CARD_COLOR, CARD_KINDS, CARD_NAME, HIGH_BONUS, QUICK_POWER, bustChance, handOf, layHand, rkDocOf } from '../engine/cards';
import { CardGlyph } from './CardGlyph';
import { beatInBar, fortissimoReady, MOVEMENT_LABEL, movementOf, requiemOf, roundArmed } from '../engine/tempo';

interface Props {
  state: BattleState;
  /** 5.15 천칭처럼 바로 피해를 주는 장치용 */
  ctx?: BattleCtx;
  selected: ReadonlySet<number>;
  aiming: boolean;
  onAim: () => void;
  /** 길게 눌렀을 때: 장치 설명 카드 (3.36.2) */
  onInfo: () => void;
  onToggleSiege: () => void;
  onToast: (msg: string) => void;
  /** 처음 써 보기 안내 중: 버튼을 깜빡여 가리킨다 (3.4.0) */
  hint?: boolean;
}

export function MechanicButton({ state: s, ctx, selected, aiming, onAim, onToggleSiege, onToast, onInfo, hint }: Props) {
  const m = mechanicOf(s);
  if (!m) return null;

  let title = m.name;
  let sub = '';
  let ready = true;
  let fill: number | null = null;
  let onClick = onAim;
  /** 길게 누르기: 보통은 설명 카드, 5.33 포르낙스는 알아서 골라 벼리기 */
  let onHold = onInfo;
  /** 5.33 별 조각 수 (버튼 왼쪽 위 별 옆) */
  let shardTag: string | null = null;
  /** 5.34 야누: 지금 더 많이 서 있는 층 (버튼 왼쪽 위 '빛' · '그늘') */
  let layerTag: 'light' | 'shade' | null = null;
  /** 5.15 천칭: 두 접시 막대 (0~1) */
  let pans: { l: number; r: number; restL: boolean; restR: boolean } | null = null;
  /** 5.31 판결 기입: 모아 둔 판결 칸 */
  let pips: { n: number; max: number; color?: string } | null = null;
  /** 5.32 박자: 지금 마디 안 몇째 박인가 (0 = 강박) · 모든 박이 강박인가(레퀴엠) */
  let heardArt: string | undefined;
  let beats: { at: number; all: boolean } | null = null;
  /** 5.101 패 돌리기: 손에 든 패 (이름 아래 여섯 칸) · 방금 판이 깨졌는가 */
  let cards: { hand: CardKind[]; bust: boolean } | null = null;

  if (m.type === 'orbitalShip') {
    const sh = shipOf(s)!;
    const cheapest = Math.min(...SHIP_ACTIONS.map((k) => m[k].cost));
    fill = sh.power / sh.max;
    ready = sh.power >= cheapest;
    const can = SHIP_ACTIONS.filter((k) => sh.power >= m[k].cost);
    sub = `동력 ${Math.floor(sh.power)}/${sh.max}${can.length === 3 ? ' · 모두 가능' : ''}`;
    onClick = () => {
      if (!ready) { onToast(`트와일라잇 동력이 모자랍니다 (가장 싼 지원 ${cheapest}). 내 병력이 싸우면 더 빨리 찹니다`); return; }
      // 고른 지원을 쓸 동력이 없으면, 쓸 수 있는 것으로 바꿔 둔다
      if (sh.power < m[shipPickOf(s)].cost) setShipPick(s, can[0]);
      onAim();
    };
  } else if (m.type === 'duel') {
    const du = duelOf(s);
    const hero = suitHero(s, m);
    const lb = duelLabel(s, m); // 벨로 교리: 도발 · 연속 결투 · 사냥 선포
    title = du.active > 0 ? (lb.title === '사냥 선포' ? '사냥 중' : '결투 중') : lb.title;
    ready = !!hero && du.active <= 0 && du.wait <= 0;
    fill = du.active > 0 ? du.active / lb.dur : 1 - Math.min(1, du.wait / lb.cd);
    sub = !hero ? '벨로 회복 중' : du.active > 0 ? `${Math.ceil(du.active)}초 남음` : ready ? `준비 · 승리 ${du.wins}` : `${Math.ceil(du.wait)}초 뒤`;
    onClick = () => {
      const r = useDuel(s);
      if (r.ok) {
        const t = duelOf(s).target, nm = t ? unitById.get(t.defId)?.name ?? '적' : '적';
        onToast(lb.title === '도발' ? '도발! 곁의 적이 벨로만 노립니다' : lb.title === '사냥 선포' ? `사냥 선포! 표적: ${nm}. 모든 병력이 더 세게 칩니다` : `결투 선포! 상대: ${nm}. 쓰러뜨리면 ${lb.title === '연속 결투' ? '곧바로 다음 상대와 결투' : '체력 회복과 사기 상승'}`);
        return;
      }
      if (r.reason === 'noTitan') onToast('벨로가 회복 중입니다. 기지에서 다시 나오면 쓸 수 있습니다');
      else if (r.reason === 'noTarget') onToast('벨로 곁에 결투할 적이 없습니다. 적에게 다가간 뒤 누르세요');
      else if (du.active > 0) onToast('이미 결투 중입니다');
      else onToast(`${Math.ceil(du.wait)}초 뒤에 다시 선포할 수 있습니다`);
    };
  } else if (m.type === 'brawl') {
    // 4.77 자르칸: 투지(때릴 때마다 쌓임)와 잡아 던지기 대기시간을 함께 보인다. 조준 없이 바로 던진다
    const br = brawlOf(s);
    const hero = brawlHero(s, m);
    title = '잡아 던지기';
    ready = !!hero && br.wait <= 0;
    fill = 1 - br.wait / m.cooldown;
    sub = !hero ? `자르칸 회복 중 · 투지 ${Math.floor(br.fury)}` : ready ? `투지 ${Math.floor(br.fury)}/${br.max} · 준비` : `투지 ${Math.floor(br.fury)}/${br.max} · ${Math.ceil(br.wait)}초`;
    onClick = () => {
      const r = useGrab(s);
      if (r.ok) { const t = s.units.find((u) => u.uid === r.uid); const nm = t ? unitById.get(t.defId)?.name ?? '적' : '적'; onToast(r.slam ? `${josa(nm, '을/를')} 그 자리에 메쳤습니다!` : `${josa(nm, '을/를')} 잡아 적이 몰린 쪽으로 던졌습니다!`); return; }
      if (r.reason === 'noTitan') onToast('자르칸이 회복 중입니다. 기지에서 다시 나오면 쓸 수 있습니다');
      else if (r.reason === 'noTarget') onToast('자르칸 곁에 붙잡을 적이 없습니다. 적에게 붙은 뒤 누르세요');
      else onToast(`${Math.ceil(br.wait)}초 뒤에 다시 던질 수 있습니다`);
    };
  } else if (m.type === 'scrapGrab') {
    // 5.7 브란 고철 집게: 충전 · 거신 둘레 고철 무게. 조준 없이 바로 끌어온다
    const g = grabGiant(s, m);
    const w = grabbable(s, m).weight;
    const all = (s.mechanic.scrap ?? []).reduce((a, p) => a + p.n, 0);
    title = '고철 집게';
    fill = s.mechanic.charge;
    ready = !!g && s.mechanic.charge >= 1 && w > 0;
    sub = !g ? '거신 정비 중' : s.mechanic.charge < 1 ? `충전 ${Math.floor(s.mechanic.charge * 100)}% · 고철 ${w}` : w ? `고철 ${w} · 끌어오기` : all ? `거신 곁에 고철 없음` : '고철 없음';
    onClick = () => {
      const r = useScrapGrab(s);
      if (r.ok) { const gain = grabGain(m, s.mechanic.grabLast?.n ?? 0); onToast(`고철 ${josa(String(s.mechanic.grabLast?.n ?? 0), '을/를')} 덧댔습니다! 보호막 ${Math.round(gain.shield * 100)}% · 공격력 +${Math.round(gain.damage * 100)}%`); return; }
      if (r.reason === 'noTitan') onToast('거신이 정비 중입니다. 기지에서 다시 일어서면 쓸 수 있습니다');
      else if (r.reason === 'charge') onToast('고철 집게 충전 중입니다');
      else onToast(all ? `거신 곁(${m.pickRadius} 안)에 고철 더미가 없습니다. 더미 쪽으로 거신을 움직이세요` : '고철 더미가 없습니다. 거신 곁에서 적을 부수면 고철이 남습니다');
    };
  } else if (m.type === 'tanker') {
    // 5.7 세라프 공중 급유선: 떠 있으면 남은 시간, 아니면 충전
    const t = liveTanker(s);
    const left = t && s.mechanic.tanker ? Math.max(0, s.mechanic.tanker.until - s.time) : 0;
    const air = !!airCenter(s, m);
    title = t ? '급유 중' : '공중 급유선';
    fill = t ? left / m.duration : s.mechanic.charge;
    ready = !t && s.mechanic.charge >= 1 && air;
    sub = t ? `${Math.ceil(left)}초 남음` : s.mechanic.charge < 1 ? `충전 ${Math.floor(s.mechanic.charge * 100)}%` : air ? '띄울 수 있음' : '비행 병력 없음';
    onClick = () => {
      const r = useTanker(s);
      if (r.ok) { onToast(`급유선 출격! ${m.duration}초 동안 곁의 비행 병력 회복 + 공격 속도 +${Math.round(m.attackSpeed * 100)}%`); return; }
      if (t) onToast('급유선이 이미 떠 있습니다');
      else if (r.reason === 'noTarget') onToast('비행 병력이 없습니다. 비행 병력을 뽑은 뒤 띄우세요');
      else onToast('공중 급유선 충전 중입니다');
    };
  } else if (m.type === 'overdrive') {
    const od = overdriveOf(s);
    const hero = suitHero(s, m);
    title = od.active > 0 ? '폭주 중' : od.heat > 0 ? '과열' : '과부하 폭주';
    ready = !!hero && od.active <= 0 && od.heat <= 0 && od.charge >= 1;
    fill = od.active > 0 ? od.active / m.duration : od.heat > 0 ? 1 - od.heat / m.overheat : od.charge;
    sub = !hero ? '강화복 정비 중' : od.active > 0 ? `${Math.ceil(od.active)}초 남음` : od.heat > 0 ? `${Math.ceil(od.heat)}초 식는 중`
      : ready ? '폭주 준비 완료' : `출력 ${Math.floor(od.charge * 100)}%`;
    // 과열 운전 교리: 켜 둔 동안 막대 = 열, 다시 누르면 식힌다
    if (od.level !== undefined) {
      if (od.active > 0) {
        title = '과열 운전'; ready = true; fill = od.level;
        sub = `열 ${Math.floor(od.level * 100)}% · 눌러서 식히기`;
      } else if ((od.stall ?? 0) > 0) { title = '과열 정지'; sub = `${Math.ceil(od.stall!)}초 멈춤`; }
    }
    onClick = () => {
      const r = useOverdrive(s);
      if (r.ok && od.level !== undefined) { onToast(od.active > 0 ? '폭주를 식힙니다' : '과열 운전 시작! 오래 끌수록 강해지지만, 열이 가득 차면 멈춰 섭니다'); return; }
      if (r.ok) { onToast(`과부하 폭주! ${m.duration}초 동안 광선 연사 + 가슴 광선 자동 발사`); return; }
      if (r.reason === 'noTitan') onToast('강화복이 정비 중입니다. 기지에서 다시 나오면 쓸 수 있습니다');
      else if (od.active > 0) onToast('이미 폭주 중입니다');
      else if (od.heat > 0) onToast(`과열을 식히는 중입니다. ${Math.ceil(od.heat)}초 뒤부터 출력이 다시 찹니다`);
      else onToast('출력이 아직 덜 찼습니다. 적 곁에서 싸우면 빨리 찹니다');
    };
  } else if (m.type === 'phaseDash') {
    const hero = suitHero(s, m);
    fill = s.mechanic.charge;
    ready = !!hero && s.mechanic.charge >= 1;
    const nm = commanderById.get(s.loadout.mainCommanderId)?.hero?.callName ?? '이온';
    sub = !hero ? (m.chill ? `${nm} 쓰러짐` : '이온 돌아오는 중') : ready ? (m.chill ? '돌격할 수 있음' : '건너뛸 수 있음') : `충전 ${Math.floor(s.mechanic.charge * 100)}%`;
    if (!hero) onClick = () => onToast(m.chill ? `${josa(nm, '이/가')} 다시 출격하면 쓸 수 있습니다` : '이온이 다시 자라는 중입니다. 기지에서 나오면 쓸 수 있습니다');
    else if (!ready) onClick = () => onToast(`${m.name} 충전 중입니다 (${Math.floor(s.mechanic.charge * 100)}%)`);
  } else if (m.type === 'descent') {
    const hero = suitHero(s, m);
    fill = s.mechanic.descent ? 0 : s.mechanic.charge;
    ready = !!hero && s.mechanic.charge >= 1 && !s.mechanic.descent;
    sub = !hero ? '엑스마키나 돌아오는 중' : s.mechanic.descent ? '내려앉는 중' : ready ? '내려앉을 수 있음' : `충전 ${Math.floor(s.mechanic.charge * 100)}%`;
    if (!hero) onClick = () => onToast('엑스마키나가 다시 내려오는 중입니다. 기지에서 나오면 쓸 수 있습니다');
    else if (s.mechanic.descent) onClick = () => onToast('이미 내려앉는 중입니다');
    else if (!ready) onClick = () => onToast(`강림 충전 중입니다 (${Math.floor(s.mechanic.charge * 100)}%)`);
  } else if (m.type === 'soulHarvest') {
    const hero = suitHero(s, m);
    fill = s.mechanic.charge;
    ready = !!hero && s.mechanic.charge >= 1;
    const souls = s.heroes?.player?.souls ?? 0;
    sub = !hero ? '카론 다시 깨어나는 중' : ready ? `거둘 수 있음 · 넋 ${souls}` : `충전 ${Math.floor(s.mechanic.charge * 100)}% · 넋 ${souls}`;
    if (!hero) onClick = () => onToast('카론이 다시 깨어나는 중입니다. 기지에서 나오면 쓸 수 있습니다');
    else if (!ready) onClick = () => onToast(`${m.name} 충전 중입니다 (${Math.floor(s.mechanic.charge * 100)}%)`);
  } else if (m.type === 'dropBeacon') {
    title = '강하 지점';
    sub = s.mechanic.beacon ? '신호기 설치됨' : '기지 (기본)';
  } else if (m.type === 'siegeMode') {
    const sum = siegeSummary(s, selected);
    const allSieged = sum.capable > 0 && sum.sieged === sum.capable;
    title = allSieged ? '공성 해제' : '공성 전개';
    sub = sum.capable ? `선택 ${sum.capable}기` : '공성 병종 선택';
    ready = sum.capable > 0;
    onClick = () => {
      if (!ready) {
        const names = s.buildable.map((id) => unitById.get(id)).filter((d) => d?.siege).map((d) => d!.name);
        onToast(names.length ? `${josa(names.join('·'), '을/를')} 먼저 선택하세요` : '아직 공성 병종이 없습니다');
        return;
      }
      onToggleSiege();
    };
  } else if (m.type === 'titanCannon') {
    const titan = s.units.some((u) => u.defId === m.unitId && u.controller === 'player' && u.hp > 0);
    const name = unitById.get(m.unitId)?.name ?? '거대 병기';
    title = '성채 주포';
    fill = s.mechanic.charge;
    ready = titan && s.mechanic.charge >= 1;
    sub = !titan ? `${name} 없음` : ready ? '발사 준비 완료' : `충전 ${Math.floor(s.mechanic.charge * 100)}%`;
    onClick = () => {
      if (!titan) { onToast(`${josa(name, '을/를')} 생산해야 주포를 쓸 수 있습니다`); return; }
      if (!ready) { onToast('주포가 아직 충전 중입니다'); return; }
      onAim();
    };
  } else if (m.type === 'biomass') {
    title = '생체량 변이';
    fill = s.mechanic.charge;
    ready = s.mechanic.charge >= 1;
    sub = ready ? '변이 준비 완료' : `생체량 ${Math.floor(s.mechanic.charge * 100)}%`;
    onClick = () => {
      if (!ready) { onToast('생체 병력 곁에서 적을 쓰러뜨리면 생체량이 쌓입니다'); return; }
      onAim();
    };
  } else if (m.type === 'phaseGate') {
    const placed = (s.mechanic.gates?.length ?? 0) >= 2;
    const wardenGate = vlDoctrine(s) === 'warden'; // 베일 「수호기 관문」 교리: 땅에 세우지 않고 수호기를 고른다
    title = wardenGate ? '관문 수호기 고르기' : placed ? '관문 옮기기' : '위상 관문';
    fill = s.mechanic.charge;
    ready = s.mechanic.charge >= 1;
    sub = ready ? (wardenGate ? '수호기 곁을 누르세요' : placed ? '옮길 수 있음' : '세울 수 있음') : `충전 ${Math.floor(s.mechanic.charge * 100)}%`;
    onClick = () => {
      if (!ready) { onToast('관문 충전 중입니다. 막대가 다 차면 세우거나 옮길 수 있습니다'); return; }
      onAim();
    };
  } else if (m.type === 'echoClone') {
    title = '잔향 분신';
    fill = s.mechanic.charge;
    ready = s.mechanic.charge >= 1;
    sub = ready ? '분신 준비 완료' : `충전 ${Math.floor(s.mechanic.charge * 100)}%`;
    onClick = () => {
      if (!ready) { onToast('잔향 분신 충전 중입니다'); return; }
      onAim();
    };
  } else if (m.type === 'solarLens') {
    const hd = helDoctrine(s); // 헬리아 교리: 타오르는 초점은 적을 태우고, 행군하는 빛은 저절로 따라간다
    title = hd === 'march' ? '행군하는 빛' : hd === 'burn' ? '초점 옮기기' : '렌즈 옮기기';
    fill = hd === 'march' ? 1 : s.mechanic.charge;
    ready = hd !== 'march' && s.mechanic.charge >= 1;
    sub = hd === 'march' ? '무리를 따라감' : ready ? '옮길 수 있음' : `충전 ${Math.floor(s.mechanic.charge * 100)}%`;
    onClick = () => {
      if (hd === 'march') { onToast('빛의 원이 내 병력 무리를 자동으로 따라다닙니다'); return; }
      if (!ready) { onToast('렌즈 충전 중입니다. 막대가 다 차면 빛의 원을 옮길 수 있습니다'); return; }
      onAim();
    };
  } else if (m.type === 'raiseDead') {
    // 3.36.2 패시브: 누를 필요 없이 저절로 일어난다. 버튼은 지금 서 있는 망령 수만 보여 준다
    const up = raisedUnits(s).length;
    const n = s.mechanic.remnants?.length ?? 0;
    const em = echRaiseMech(s, 'player', m); // 에코 교리가 바꾼 수치
    const doc = echButtonSub(s);
    title = '망령 일으키기';
    fill = doc ? doc.fill : up / em.maxUnits;
    ready = false;
    sub = doc ? doc.sub : `망령 ${up}/${em.maxUnits}${n ? ` · 넋 ${n}` : ''}`;
    onClick = () => onToast(doc ? doc.toast : `자동 장치입니다. 에코 병력 곁에서 쓰러진 적은 잠시 뒤 자동으로 망령으로 일어나 ${Math.round(em.duration)}초 동안 함께 싸웁니다 (동시에 ${em.maxUnits}기까지)`);
  } else if (m.type === 'magnet') {
    const n = (s.mechanic.scrap ?? []).reduce((a, p) => a + p.n, 0);
    title = '거대 자석';
    fill = s.mechanic.charge;
    ready = s.mechanic.charge >= 1;
    sub = ready ? `내릴 수 있음 · 쇳덩이 ${n}` : `충전 ${Math.floor(s.mechanic.charge * 100)}% · 쇳덩이 ${n}`;
    onClick = () => {
      if (!ready) { onToast('거대 자석 충전 중입니다. 막대가 다 차면 싸우는 곳에 내릴 수 있습니다'); return; }
      onAim();
    };
  } else if (m.type === 'eclipse') {
    // 녹스 교리: 기나긴 밤은 끝나지 않고(충전이 차면 옮긴다), 새벽 섬광·그늘 사냥은 지속이 다르다
    const nd = noxDoctrine(s), night = nd === 'night';
    const live = activeEclipse(s);
    const e = night ? null : live;
    title = nd === 'hunt' ? '그늘 사냥' : '일식';
    fill = e ? (e.until - s.time) / (e.from !== undefined ? e.until - e.from : m.duration) : s.mechanic.charge;
    ready = !e && s.mechanic.charge >= 1;
    sub = e ? `어둠 ${Math.ceil(e.until - s.time)}초` : ready ? (live ? '옮길 수 있음' : '드리울 수 있음') : `충전 ${Math.floor(s.mechanic.charge * 100)}%`;
    onClick = () => {
      if (e) { onToast('일식이 이미 드리워져 있습니다. 끝나면 다시 충전됩니다'); return; }
      if (!ready) { onToast('일식 충전 중입니다'); return; }
      onAim();
    };
  } else if (m.type === 'frostSanctum') {
    const e = activeSanctum(s);
    const fort = fortOn(s, 'player'); // 린네아 「얼음 요새」 교리: 닫히지 않고, 충전이 차면 옮겨 세운다
    const again = sanctumAlwaysCharges(s, 'player'); // 얼음 요새·행진 성소 교리: 서 있는 동안에도 충전
    title = '얼음 성소';
    fill = e && !again ? (e.until - s.time) / m.duration : s.mechanic.charge;
    ready = (!e || again) && s.mechanic.charge >= 1;
    sub = fort && e ? (ready ? '옮길 수 있음' : `요새 · 충전 ${Math.floor(s.mechanic.charge * 100)}%`)
      : again && e ? (ready ? '다시 세울 수 있음' : `성소 ${Math.ceil(e.until - s.time)}초 · 충전 ${Math.floor(s.mechanic.charge * 100)}%`)
      : e ? `성소 ${Math.ceil(e.until - s.time)}초` : ready ? '세울 수 있음' : `충전 ${Math.floor(s.mechanic.charge * 100)}%`;
    onClick = () => {
      if (e && !again) { onToast('얼음 성소를 이미 세워 두었습니다. 닫히면 다시 충전됩니다'); return; }
      if (!ready) { onToast('얼음 성소 충전 중입니다'); return; }
      onAim();
    };
  } else if (m.type === 'tideSpring') {
    const e = activeSpring(s);
    title = '물보라 샘';
    fill = e ? (e.until - s.time) / m.duration : s.mechanic.charge;
    ready = !e && s.mechanic.charge >= 1;
    sub = e ? `샘 ${Math.ceil(e.until - s.time)}초` : ready ? '터뜨릴 수 있음' : `충전 ${Math.floor(s.mechanic.charge * 100)}%`;
    onClick = () => {
      if (e) { onToast('물보라 샘이 이미 솟고 있습니다. 끝나면 다시 충전됩니다'); return; }
      if (!ready) { onToast('물보라 샘 충전 중입니다'); return; }
      onAim();
    };
  } else if (m.type === 'furnace') {
    const e = activeFurnace(s);
    title = '이동 용광로';
    fill = e ? (e.until - s.time) / m.duration : s.mechanic.charge;
    ready = !e && s.mechanic.charge >= 1;
    sub = e ? `용광로 ${Math.ceil(e.until - s.time)}초` : ready ? '세울 수 있음' : `충전 ${Math.floor(s.mechanic.charge * 100)}%`;
    onClick = () => {
      if (e) { onToast('용광로가 이미 타고 있습니다. 터지면 다시 충전됩니다'); return; }
      if (!ready) { onToast('이동 용광로 충전 중입니다'); return; }
      onAim();
    };
  } else if (m.type === 'hostTakeover') {
    title = '숙주 장악';
    fill = s.mechanic.charge;
    ready = s.mechanic.charge >= 1;
    const n = s.units.filter((u) => u.infested && u.controller === 'player' && u.hp > 0).length;
    sub = ready ? '빼앗을 수 있음' : n ? `꼭두각시 ${n}기 · 충전 ${Math.floor(s.mechanic.charge * 100)}%` : `충전 ${Math.floor(s.mechanic.charge * 100)}%`;
    onClick = () => {
      if (!ready) { onToast('숙주 장악 충전 중입니다'); return; }
      onAim();
    };
  } else if (m.type === 'iceHunt') {
    const e = activeHunt(s);
    title = '빙판 사냥터';
    fill = e ? (e.until - s.time) / m.duration : s.mechanic.charge;
    const trap = s.loadout.doctrineId === 'ska_docPack'; // 「덫 사냥」 교리: 깔려 있는 동안에도 충전이 찬다
    ready = !e && s.mechanic.charge >= 1;
    sub = e ? `사냥 ${Math.ceil(e.until - s.time)}초${trap ? ` · 충전 ${Math.floor(s.mechanic.charge * 100)}%` : ''}` : ready ? '펼칠 수 있음' : `충전 ${Math.floor(s.mechanic.charge * 100)}%`;
    onClick = () => {
      if (e) { onToast(trap ? '얼음판이 이미 깔려 있습니다. 끝나면 다시 깔 수 있습니다' : '사냥터가 이미 펼쳐져 있습니다. 끝나면 다시 충전됩니다'); return; }
      if (!ready) { onToast('빙판 사냥터 충전 중입니다'); return; }
      onAim();
    };
  } else if (m.type === 'blizzard') {
    const e = activeBlizzard(s);
    title = '눈보라';
    fill = e ? (e.until - s.time) / (e.from !== undefined ? e.until - e.from : m.duration) : s.mechanic.charge;
    ready = !e && s.mechanic.charge >= 1;
    sub = e ? `눈보라 ${Math.ceil(e.until - s.time)}초` : ready ? '부를 수 있음' : `충전 ${Math.floor(s.mechanic.charge * 100)}%`;
    onClick = () => {
      if (e) { onToast('눈보라가 이미 몰아치고 있습니다. 끝나면 다시 충전됩니다'); return; }
      if (!ready) { onToast('눈보라 충전 중입니다'); return; }
      onAim();
    };
  } else if (m.type === 'rewind') {
    title = '되감기';
    fill = s.mechanic.charge;
    ready = s.mechanic.charge >= 1;
    sub = ready ? `${m.seconds}초 전으로` : `충전 ${Math.floor(s.mechanic.charge * 100)}%`;
    onClick = () => {
      if (!ready) { onToast('되감기 충전 중입니다. 막대가 다 차면 구역 안 병력을 몇 초 전으로 되돌릴 수 있습니다'); return; }
      onAim();
    };
  } else if (m.type === 'spawnNest') {
    const n = liveNests(s).length;
    title = '산란 둥지';
    fill = s.mechanic.charge;
    ready = s.mechanic.charge >= 1;
    sub = ready ? `심을 수 있음 · 둥지 ${n}/${m.maxNests}` : `충전 ${Math.floor(s.mechanic.charge * 100)}% · 둥지 ${n}`;
    onClick = () => {
      if (!ready) { onToast('둥지 충전 중입니다. 막대가 다 차면 아군 곁에 둥지를 심을 수 있습니다'); return; }
      onAim();
    };
  } else if (m.type === 'fieldBuild') {
    // 5.6 야전 축조: 짓는 중이면 진행률, 아니면 충전 · 포대 수
    const site = fieldSite(s);
    const nb = fieldBatteries(s).length;
    const crew = engineersOf(s, m, 'player').length;
    title = '야전 축조';
    fill = site ? site.progress : s.mechanic.charge;
    ready = !site && s.mechanic.charge >= 1 && crew > 0;
    sub = site ? (site.crew ? `짓는 중 ${Math.floor(site.progress * 100)}% · 공병 ${site.crew}` : `공병 기다리는 중 ${Math.floor(site.progress * 100)}%`)
      : s.mechanic.charge < 1 ? `충전 ${Math.floor(s.mechanic.charge * 100)}% · 포대 ${nb}/${m.maxBatteries}`
      : crew ? `세울 수 있음 · 포대 ${nb}/${m.maxBatteries}` : '공병 없음';
    onClick = () => {
      if (site) { onToast('짓는 중인 포대가 있습니다. 다 지으면 다시 충전됩니다'); return; }
      if (s.mechanic.charge < 1) { onToast('야전 축조 충전 중입니다'); return; }
      if (!crew) { onToast('전투 공병이 없습니다. 공병을 뽑으면 포대를 지을 수 있습니다'); return; }
      onAim();
    };
  } else if (m.type === 'burrowNet' || m.type === 'ambushMark' || m.type === 'tentacle') {
    // 5.6: 심층족 장치도 충전 막대를 보인다
    fill = s.mechanic.charge;
    ready = s.mechanic.charge >= 1;
    const extra = m.type === 'burrowNet' ? ` · 입구 ${liveMouths(s).length}/${m.maxMouths}` : '';
    sub = ready ? `쓸 수 있음${extra}` : `충전 ${Math.floor(s.mechanic.charge * 100)}%${extra}`;
    onClick = () => {
      if (!ready) { onToast(`${m.name} 충전 중입니다`); return; }
      onAim();
    };
  } else if (m.type === 'bulkhead') {
    // 5.84 마르타: 벽이 서 있으면 남은 시간과 막아 낸 피해, 다시 누르면 바로 밀고 나간다
    const w = wallOf(s, 'player');
    const bare = mtaDocOf(s, 'player') === 'bare';
    if (w) {
      fill = Math.max(0, (w.until - s.time) / Math.max(0.1, w.until - w.start));
      ready = !w.push;
      const hold = mtaDocOf(s, 'player') === 'hold';
      title = w.push ? '밀고 나가는 중' : hold ? '벽 거두기' : '밀고 나가기';
      sub = `막아 냄 ${Math.round(w.blocked)} · ${Math.max(0, Math.ceil(w.until - s.time))}초`;
      onClick = () => { if (!w.push) pushWall(s); };
    } else {
      fill = s.mechanic.charge;
      ready = s.mechanic.charge >= 1;
      if (bare) title = '문짝 던지기';
      sub = ready ? (bare ? '던질 수 있음' : '세울 수 있음') : `충전 ${Math.floor(s.mechanic.charge * 100)}%`;
      onClick = () => {
        if (!ready) { onToast(bare ? '문짝을 다시 집어 드는 중입니다' : '격벽 충전 중입니다'); return; }
        onAim();
      };
    }
  } else if (m.type === 'echoStake') {
    // 5.14 테레스: 충전 막대 · 서 있는 말뚝 수
    const n = liveStakes(s).length;
    fill = s.mechanic.charge;
    ready = s.mechanic.charge >= 1;
    const tag = ` · 말뚝 ${n}/${m.maxStakes}`;
    sub = ready ? `박을 수 있음${tag}` : `충전 ${Math.floor(s.mechanic.charge * 100)}%${tag}`;
    onClick = () => {
      if (!ready) { onToast('울림 말뚝 충전 중입니다'); return; }
      onAim();
    };
  } else if (m.type === 'riftTrap') {
    // 5.16 미로: 충전이 차 있으면 덫 놓기, 아니면 출구 옮기기 (조준 띠에서 서로 바꿀 수 있다)
    const t = trapStatus(s);
    const canTrap = s.mechanic.charge >= 1;
    fill = s.mechanic.charge;
    ready = true;
    title = canTrap ? '덫 놓기' : '출구 옮기기';
    const tag = `${t.total ? ` · 열린 덫 ${t.open}/${t.total}` : ''}${t.held ? ` · 틈 속 ${t.held}` : ''}`;
    sub = canTrap ? `놓을 수 있음${tag}` : exitLocked(s) ? `출구 잠김${tag}` : `충전 ${Math.floor(s.mechanic.charge * 100)}%${tag}`;
    onClick = () => {
      s.mechanic.riftExitMode = !canTrap;
      if (!canTrap) onToast('덫 충전 중입니다. 출구를 옮길 곳을 누르세요 (옮기면 잠깐 잠깁니다)');
      onAim();
    };
  } else if (m.type === 'wailingBell') {
    // 5.13 오연: 충전이 차 있으면 종을 세우고, 아니면 울릴 수 있는 종을 모두 울린다 (태블릿에서 종을 직접 눌러도 울림)
    const bells = liveBells(s);
    const ringable = readyBells(s).length;
    const canPlace = s.mechanic.charge >= 1;
    fill = s.mechanic.charge;
    ready = canPlace || ringable > 0;
    title = canPlace ? '종 세우기' : ringable ? '종 울리기' : m.name;
    const tag = ` · 종 ${bells.length}/${oyBellMech(s, 'player', m).maxBells}`; // 오연 교리가 바꾼 종 수
    sub = canPlace ? `세울 수 있음${tag}` : ringable ? `울릴 종 ${ringable}${tag}` : `충전 ${Math.floor(s.mechanic.charge * 100)}%${tag}`;
    onClick = () => {
      if (canPlace) { onAim(); return; }
      if (ringable) { const n = ringAll(s); onToast(`종 ${n}개가 울렸습니다. ${oyDoctrine(s) === 'freeze' ? '주변의 적이 그 자리에 얼어붙습니다' : '주변의 적이 겁에 질려 달아납니다'}`); return; }
      if (!bells.length) { onToast('흐느끼는 종 충전 중입니다'); return; }
      const wait = Math.ceil(Math.min(...bells.map((b) => b.readyAt - s.time)));
      onToast(`종이 아직 떨리고 있습니다. ${wait}초 뒤에 다시 울릴 수 있습니다`);
    };
  } else if (m.type === 'crystalChain') {
    // 5.21 에반 결정화 연쇄: 충전 막대 + 잠식된 적 수. 조준 없이 바로 터뜨린다
    const n = corrodedFoes(s).length;
    const total = Math.floor(totalCorrode(s));
    fill = s.mechanic.charge;
    ready = s.mechanic.charge >= 1 && n > 0;
    title = m.name;
    sub = s.mechanic.charge < 1 ? `충전 ${Math.floor(s.mechanic.charge * 100)}% · 잠식 ${n}` : n ? `잠식된 적 ${n} · 겹 ${total}` : '잠식된 적 없음';
    onClick = () => {
      if (!ctx) return;
      const r = releaseChain(s, ctx);
      if (r.ok) { onToast(`결정화 연쇄! 잠식된 적 ${r.n}기가 터졌습니다. 겹의 절반이 곁으로 번집니다`); return; }
      if (r.reason === 'charge') onToast(`결정화 연쇄 충전 중입니다 (${Math.floor(s.mechanic.charge * 100)}%)`);
      else onToast('잠식된 적이 없습니다. 에반의 병력이 적을 칠 때마다 잠식이 쌓입니다');
    };
  } else if (m.type === 'droneSwarm') {
    // 5.22 볼코바 집결: 충전 막대 · 드론 수. 모여 있는 동안은 구조체 남은 시간
    const sw = swarmUnit(s, 'player');
    const n = droneCount(s, 'player');
    title = m.name;
    if (sw) {
      const left = Math.max(0, (sw.expireAt ?? s.time) - s.time);
      fill = left / m.duration;
      ready = false;
      sub = `모여 있음 · ${Math.ceil(left)}초 · 드론 ${s.mechanic.swarmDrones ?? 0}`;
    } else {
      fill = s.mechanic.charge;
      ready = s.mechanic.charge >= 1;
      sub = ready ? `모을 수 있음 · 드론 ${n}` : `충전 ${Math.floor(s.mechanic.charge * 100)}% · 드론 ${n}`;
    }
    onClick = () => {
      if (sw) { onToast('드론이 이미 모여 있습니다. 구조체가 흩어지면 다시 충전됩니다'); return; }
      if (!ready) { onToast(`집결 충전 중입니다 (${Math.floor(s.mechanic.charge * 100)}%)`); return; }
      onAim();
    };
  } else if (m.type === 'railway') {
    // 5.24 로코 선로 깔기: 충전 막대. 선로가 깔려 있으면 남은 시간·열차 상태도 함께
    const t = trackOf(s, 'player');
    const left = t ? Math.ceil(t.until - s.time) : 0;
    const train = t ? trainOf(s, 'player') : null;
    title = m.name;
    fill = s.mechanic.charge;
    ready = s.mechanic.charge >= 1;
    const tail = t ? ` · 선로 ${left}초${train ? '' : ' (열차 부서짐)'}` : '';
    sub = ready ? `깔 수 있음${tail}` : `충전 ${Math.floor(s.mechanic.charge * 100)}%${tail}`;
    onClick = () => {
      if (!ready) { onToast(`선로 깔기 충전 중입니다 (${Math.floor(s.mechanic.charge * 100)}%)${t ? `. 지금 선로는 ${left}초 남았습니다` : ''}`); return; }
      onAim();
    };
  } else if (m.type === 'verdict') {
    // 5.31 카논 판결 기입: 판결 칸(모아 둔 수) + 다음 판결까지의 충전 막대
    const n = verdictCharges(s, 'player');
    const live = s.verdicts?.filter((v) => v.who === 'player').length ?? 0;
    const selfWrit = s.loadout.doctrineId === 'cn_docEvidence'; // 「즉결 심판」 교리: 손으로 쓰지 않는다
    if (!selfWrit) pips = { n, max: m.maxCharges };
    ready = n >= 1;
    fill = n >= m.maxCharges ? 1 : s.mechanic.charge;
    const tail = live ? ` · 기입 ${live}` : '';
    sub = n >= m.maxCharges ? `판결 ${n}/${m.maxCharges}${tail}` : `판결 ${n}/${m.maxCharges} · ${Math.floor(s.mechanic.charge * 100)}%${tail}`;
    if (selfWrit) { fill = Math.min(1, live / 2); sub = live ? `자동으로 기입 ${live}` : '증거 5겹이면 기입'; }
    onClick = () => {
      if (selfWrit) { onToast('즉결 심판 교리: 증거가 5겹 쌓인 적에게 판결이 자동으로 기입됩니다'); return; }
      if (!ready) { onToast(`판결을 모으는 중입니다 (다음 판결 ${Math.floor(s.mechanic.charge * 100)}%)`); return; }
      onAim();
    };
  } else if (m.type === 'shed') {
    // 5.38 케흐트 탈피: 탈피 칸(모아 둔 수) + 다음 탈피까지의 충전 막대 + 지도 위 허물 수
    const n = shedCharges(s, 'player');
    const husks = liveHusks(s, 'player').length;
    pips = { n, max: m.maxCharges, color: '#c8f07a' };
    ready = n >= 1;
    fill = n >= m.maxCharges ? 1 : s.mechanic.charge;
    const tail = husks ? ` · 허물 ${husks}` : '';
    sub = n >= m.maxCharges ? `탈피 ${n}/${m.maxCharges}${tail}` : `탈피 ${n}/${m.maxCharges} · ${Math.floor(s.mechanic.charge * 100)}%${tail}`;
    onClick = () => {
      if (!ready) { onToast(`탈피를 모으는 중입니다 (다음 탈피 ${Math.floor(s.mechanic.charge * 100)}%)`); return; }
      onAim();
    };
  } else if (m.type === 'garden') {
    // 5.36 루엔 씨앗 심기: 씨앗 칸(모아 둔 수) + 다음 씨앗까지의 충전 막대 + 지금 식물 수
    const n = seedCharges(s, 'player');
    const grown = plantsOf(s, 'player', false).length;
    pips = { n, max: m.maxCharges, color: '#f5b83d' };
    ready = n >= 1;
    fill = n >= m.maxCharges ? 1 : s.mechanic.charge;
    sub = n >= m.maxCharges ? `씨앗 ${n}/${m.maxCharges} · 식물 ${grown}/${m.maxPlants}` : `씨앗 ${n}/${m.maxCharges} · ${Math.floor(s.mechanic.charge * 100)}% · 식물 ${grown}/${m.maxPlants}`;
    onClick = () => {
      if (!ready) { onToast(`씨앗을 모으는 중입니다 (다음 씨앗 ${Math.floor(s.mechanic.charge * 100)}%)`); return; }
      onAim();
    };
  } else if (m.type === 'avalanche') {
    // 5.35 그리다 눈사태: 눈덩이 칸(모아 둔 수) + 다음 눈덩이까지의 충전 막대
    const n = snowCharges(s, 'player');
    const rolling = ballsOf(s, 'player').length;
    pips = { n, max: m.maxCharges, color: '#dff4ff' };
    ready = n >= 1;
    fill = n >= m.maxCharges ? 1 : s.mechanic.charge;
    const tail = (s.mechanic.snowSplit ? ' · 경보' : '') + (rolling ? ` · 구르는 중 ${rolling}` : '');
    sub = n >= m.maxCharges ? `눈덩이 ${n}/${m.maxCharges}${tail}` : `눈덩이 ${n}/${m.maxCharges} · ${Math.floor(s.mechanic.charge * 100)}%${tail}`;
    onClick = () => {
      if (!ready) { onToast(`눈덩이를 모으는 중입니다 (다음 눈덩이 ${Math.floor(s.mechanic.charge * 100)}%)`); return; }
      onAim();
    };
  } else if (m.type === 'mirror') {
    // 5.37 세실리아 거울판: 거울판 칸(모아 둔 수) + 다음 거울판까지의 충전 막대 + 서 있는 수
    const n = mirrorCharges(s, 'player');
    const up = platesOf(s, 'player').length;
    pips = { n, max: m.maxCharges, color: '#e8eef8' };
    ready = n >= 1;
    fill = n >= m.maxCharges ? 1 : s.mechanic.charge;
    const tail = up ? ` · 선 거울 ${up}/${m.maxPlates}` : '';
    sub = n >= m.maxCharges ? `거울판 ${n}/${m.maxCharges}${tail}` : `거울판 ${n}/${m.maxCharges} · ${Math.floor(s.mechanic.charge * 100)}%${tail}`;
    onClick = () => {
      if (!ready) { onToast(`거울판을 모으는 중입니다 (다음 거울판 ${Math.floor(s.mechanic.charge * 100)}%)`); return; }
      onAim();
    };
  } else if (m.type === 'axeThrow') {
    // 5.114 시구르 도끼 던지기: 들고 있으면 던질 곳을 겨누고, 꽂혀 있으면 조준 없이 바로 되부른다
    const hero = s.units.find((u) => u.defId === 'sg_hero' && u.controller === 'player' && u.hp > 0), out = axeOut(s), set = axeSet(s);
    const a = s.mechanic.axes?.[0], n = hero && set ? recallCount(s, m, hero, 'player') : 0;
    ready = !!hero && (set || (!out && s.mechanic.charge >= 1));
    fill = set && a ? Math.max(0, (a.until - s.time) / Math.max(1, a.until - a.start)) : out ? 1 : s.mechanic.charge;
    if (!sgDocOf(s, 'player')) pips = { n: s.mechanic.rings ?? 0, max: m.maxRings, color: '#7fc9b2' };
    title = out ? '되부르기' : '도끼 던지기';
    sub = !hero ? '시구르 회복 중' : set ? (n > 0 ? `길에 적 ${n}` : '꽂혀 있음') : out ? '날아가는 중' : ready ? '꽂을 곳 고르기' : `충전 ${Math.floor(s.mechanic.charge * 100)}%`;
    onClick = () => {
      if (!hero) { onToast('시구르가 회복 중입니다. 기지에서 다시 나오면 쓸 수 있습니다'); return; }
      if (set) { if (recallAxe(s, 'player')) onToast(n > 0 ? `도끼가 돌아옵니다! 길에 적 ${n}` : '도끼가 돌아옵니다'); return; }
      if (!ready) { onToast(out ? '도끼가 날아가는 중입니다' : `도끼 던지기를 준비하는 중입니다 (${Math.floor(s.mechanic.charge * 100)}%)`); return; }
      onAim();
    };
  } else if (m.type === 'maskDance') {
    // 5.113 무영 탈 바꾸기: 제목은 다음에 쓸 탈, 아래 글은 지금 쓴 탈과 신명. 조준 없이 바로 바꾼다
    const mk = maskOf(s), hero = s.units.some((u) => u.defId === 'mu_hero' && u.controller === 'player' && u.hp > 0), nx = nextFace(mk.face), one = muDocOf(s, 'player') === 'one';
    ready = hero && s.mechanic.charge >= 1;
    fill = s.mechanic.charge;
    if (!muDocOf(s, 'player')) pips = { n: mk.spirit, max: m.maxSpirit, color: MASK_COLOR[mk.face] };
    title = `${MASK_NAME[nx]}로`;
    sub = !hero ? '무영 회복 중' : one ? `${MASK_NAME[mk.face]} ×${wornMul(s).toFixed(2)}` : ready ? `지금 ${MASK_NAME[mk.face]}` : `${MASK_NAME[mk.face]} · ${Math.ceil((1 - s.mechanic.charge) * m.recharge * (muDocOf(s, 'player') === 'quick' ? 0.55 : 1))}초`;
    onClick = () => {
      if (!ctx) return;
      const r = changeMask(s, ctx);
      if (r.ok) { s.mechanic.uses = (s.mechanic.uses ?? 0) + 1; onToast(r.face === 0 ? '붉은 탈! 곁의 아군 공격력이 오릅니다' : r.face === 1 ? '검은 탈! 곁의 아군이 단단해집니다' : '흰 탈! 곁의 아군이 회복합니다'); return; }
      onToast(r.reason === 'noTitan' ? '무영이 회복 중입니다. 기지에서 다시 나오면 쓸 수 있습니다' : `탈을 고르는 중입니다 (${Math.floor(s.mechanic.charge * 100)}%)`);
    };
  } else if (m.type === 'deadeye') {
    // 5.112 카야 정조준: 충전 → 한 발 → 쓰러뜨리면 칸(남은 총알)이 켜지고 이어 쏠 시간이 줄어든다
    const d = s.mechanic.deadeye, open = deadeyeOpen(s), max = deadeyeShots(s, m, 'player');
    ready = deadeyeReady(s);
    fill = d?.aim ? (s.time - d.aim.start) / Math.max(0.1, d.aim.at - d.aim.start) : open ? (d!.openUntil - s.time) / m.window : s.mechanic.charge;
    if (max > 1) pips = { n: d ? d.left : ready ? max : 0, max, color: '#ffc45c' };
    title = open ? '한 발 더' : '정조준';
    sub = d?.aim ? '겨누는 중' : open ? `${d!.streak}명째 · ${Math.max(0, Math.ceil(d!.openUntil - s.time))}초 안에` : ready ? (kyDocOf(s, 'player') === 'big' ? '큰 놈 고르기' : '쏠 적 고르기') : `충전 ${Math.floor(s.mechanic.charge * 100)}%`;
    onClick = () => { if (!ready) { onToast(d?.aim ? '카야가 겨누는 중입니다' : `정조준 충전 중입니다 (${Math.floor(s.mechanic.charge * 100)}%)`); return; } onAim(); };
  } else if (m.type === 'sporeFlock') {
    // 5.110 누비 홀씨 떼: 막대는 모은 꽃가루. 가득 차면 아군에게 부르라고 알린다
    const n = flockFill(s, 'player'), full = n >= 0.999, eating = flocksOf(s, 'player').some((f) => s.time - (f.eatAt ?? -9) < 0.6);
    ready = true;
    fill = n;
    sub = full ? '가득 참! 아군에게 부르기' : eating ? `모으는 중 ${Math.floor(n * 100)}%` : `꽃가루 ${Math.floor(n * 100)}%`;
    onClick = () => onAim();
  } else if (m.type === 'boltDash') {
    // 5.192 라훈 질주: 조준 없이 바로 달린다. 달리는 동안 막대는 남은 시간, 아래 글은 스친 횟수. 다시 누르면 멈춘다
    const h = s.units.find((u) => u.defId === 'rh_hero' && u.controller === 'player' && u.hp > 0), d = dashOf(s, 'player');
    ready = !!h && (!!d || s.mechanic.charge >= 1);
    fill = d ? Math.max(0, (d.until - s.time) / dashSec(s, m, 'player')) : s.mechanic.charge;
    title = d ? '멈추기' : '질주';
    sub = !h ? '라훈 회복 중' : d ? `스침 ${d.n} · 벼락 ${stopDamage(s, m, d)}` : ready ? '바로 달리기' : `충전 ${Math.floor(s.mechanic.charge * 100)}%`;
    onClick = () => {
      if (!h) { onToast('라훈이 회복 중입니다. 기지에서 다시 나오면 쓸 수 있습니다'); return; }
      if (!ready) { onToast(`라훈이 숨을 고르는 중입니다 (${Math.floor(s.mechanic.charge * 100)}%)`); return; }
      if (!ctx) return;
      const n = d ? stopDamage(s, m, d) : 0, r = useDash(s, ctx, 'player');
      if (r.ok) onToast(r.did === 'stop' ? `벼락이 터집니다! 피해 ${n}` : '라훈이 내달립니다! 다시 누르면 멈추며 벼락이 터집니다');
    };
  } else if (m.type === 'boltRod') {
    // 5.191 이르마 피뢰침: 막대는 다음 피뢰침, 아래 글은 세운 피뢰침이 모은 번개
    const rods = rodsOf(s, 'player');
    ready = s.mechanic.charge >= 1;
    fill = s.mechanic.charge;
    sub = rods.length ? `번개 ${rods.map((r) => `${Math.floor(r.charge)}/${r.full}`).join(' · ')}` : ready ? '세울 곳 고르기' : `피뢰침 ${Math.floor(s.mechanic.charge * 100)}%`;
    onClick = () => { if (!ready) { onToast(`피뢰침을 준비하는 중입니다 (${Math.floor(s.mechanic.charge * 100)}%)`); return; } onAim(); };
  } else if (m.type === 'placeSwap') {
    // 5.195 모스 자리 바꾸기: 막대는 다음 교대까지. 두 번 바꾸기 교리면 모아 둔 수도 보인다
    const h = s.units.some((u) => u.defId === 'ms_hero' && u.controller === 'player' && u.hp > 0), n = swapsLeft(s), back = s.mechanic.swapBack;
    if (msDocOf(s, 'player') === 'two') pips = { n, max: 2, color: '#ffd98a' };
    ready = h && n > 0;
    fill = s.mechanic.charge;
    sub = !h ? '모스 회복 중' : back ? `${Math.max(0, back.at - s.time).toFixed(1)}초 뒤 돌아옴` : ready ? '바꿀 아군 고르기' : `충전 ${Math.floor(s.mechanic.charge * 100)}%`;
    onClick = () => { if (!h) { onToast('모스가 회복 중입니다. 기지에서 다시 나오면 쓸 수 있습니다'); return; } if (!ready) { onToast(`모스가 자세를 고치는 중입니다 (${Math.floor(s.mechanic.charge * 100)}%)`); return; } onAim(); };
  } else if (m.type === 'pour') {
    // 7.0 나눠 담기: 작은 몸과 큰 몸의 수
    const mine = s.units.filter((u) => u.controller === 'player' && u.hp > 0), small = mine.filter((u) => BIG_OF[u.defId] && u.expireAt === undefined).length, big = mine.filter(isBig).length;
    title = m.name;
    ready = s.mechanic.charge >= 1 && small + big > 0;
    fill = s.mechanic.charge;
    sub = s.mechanic.charge < 1 ? `${Math.ceil((1 - s.mechanic.charge) * (rechargeSeconds(s) ?? m.recharge))}초` : `작은 몸 ${small} · 큰 몸 ${big}`;
    onClick = () => { if (!small && !big) { onToast('합칠 병력이 없습니다. 잔이나 물동이를 생산하세요'); return; } if (!ready) { onToast(`물이 가라앉는 중입니다 (${Math.floor(s.mechanic.charge * 100)}%)`); return; } onAim(); };
  } else if (m.type === 'wear') {
    // 6.4 입혀 주기: 남은 빈 갑옷과 입은 병력 수
    const free = freeArmors(s, 'player').length, on = wornCount(s), guard = vcDocOf(s, 'player') === 'hollow';
    title = m.name;
    ready = s.mechanic.charge >= 1 && (free > 0 || on > 0);
    fill = s.mechanic.charge;
    sub = s.mechanic.charge < 1 ? `${Math.ceil((1 - s.mechanic.charge) * (rechargeSeconds(s) ?? m.recharge))}초 · 빈 갑옷 ${free}` : guard ? `빈 갑옷 ${free}` : `빈 갑옷 ${free} · 입음 ${on}`;
    onClick = () => { if (!free && !on) { onToast('빈 갑옷이 없습니다. 먼저 빈 갑옷을 생산하세요'); return; } if (!ready) { onToast(`갑옷이 준비하는 중입니다 (${Math.floor(s.mechanic.charge * 100)}%)`); return; } onAim(); };
  } else if (m.type === 'coldRoom') {
    // 6.3 냉동실: 침대에 누운 수와 깨웠을 때의 공격력
    const n = coldOf(s).beds.length, max = bedCount(s, m, 'player');
    title = m.name;
    ready = s.mechanic.charge >= 1 && n > 0;
    fill = s.mechanic.charge;
    sub = s.mechanic.charge < 1 ? `${Math.ceil((1 - s.mechanic.charge) * (rechargeSeconds(s) ?? m.recharge))}초 · 침대 ${n}/${max}` : n ? `깨우기 · 침대 ${n}/${max}` : `침대 0/${max}`;
    onClick = () => { if (!n) { onToast('아직 잠든 병력이 없습니다. 쓰러질 만큼 맞은 병력이 침대에 담깁니다'); return; } if (!ready) { onToast(`깨울 준비를 하는 중입니다 (${Math.floor(s.mechanic.charge * 100)}%)`); return; } onAim(); };
  } else if (m.type === 'mimic') {
    // 6.2 따라 하기: 지금 기억한 스킬의 이름과 그림이 그대로 보인다
    const h = lastHeard(s);
    title = heardName(h);
    heardArt = h ? paintedIcon(h.skillId) : undefined;
    ready = s.mechanic.charge >= 1;
    fill = s.mechanic.charge;
    sub = ready ? `따라 하기 ${Math.round(mimicPower(s, m, 'player') * 100)}%` : `따라 하기 ${Math.ceil((1 - s.mechanic.charge) * (rechargeSeconds(s) ?? m.recharge))}초`;
    onClick = () => { if (!ready) { onToast(`목소리를 모으는 중입니다 (${Math.floor(s.mechanic.charge * 100)}%)`); return; } onAim(); };
  } else if (m.type === 'writ') {
    // 6.1 명령문: 단추에 지금 문장이 그대로 적힌다. 막대는 지켜서 쌓인 공격력(다 쌓이면 가득), 바꿀 수 없을 때는 남은 대기
    const w = writOf(s), st = writStack(s, m, 'player'), wait = writWait(s), open = writOpen(s);
    title = `${AIM_LABEL[w.aim]} ${w.acts.map((a) => ACT_LABEL[a]).join('·')}`;
    ready = open;
    fill = st.max > 0 ? st.now / st.max : 1 - wait / writRecharge(s, m, 'player');
    sub = `${st.max > 0 ? `공격력 +${Math.round(st.now * 100)}%` : (w.hurryUntil ?? 0) > s.time ? '공격 속도 +30%' : '바꾸면 빨라짐'}${open ? '' : ` · ${Math.ceil(wait)}초`}`;
    onClick = onAim;
  } else if (m.type === 'study') {
    // 5.194 칼릭스 적 익히기: 기억한 종류 수 + 다음에 익힐 때까지의 막대
    const n = notesOf(s, 'player')?.kinds.length ?? 0, max = studyPower(s, m, 'player').slots;
    pips = { n, max, color: '#ffd98a' };
    ready = s.mechanic.charge >= 1;
    fill = s.mechanic.charge;
    sub = ready ? (n >= max ? '익힐 적 고르기 (오래된 것은 잊음)' : '익힐 적 고르기') : `읽는 중 ${Math.floor(s.mechanic.charge * 100)}%`;
    onClick = () => { if (!ready) { onToast(`기록을 정리하는 중입니다 (${Math.floor(s.mechanic.charge * 100)}%)`); return; } onAim(); };
  } else if (m.type === 'phalanx') {
    // 5.193 도르 어깨 맞대기: 밀고 나가는 동안 막대가 줄어든다
    const p = phalanxOf(s, 'player');
    ready = !p && s.mechanic.charge >= 1;
    fill = p ? Math.max(0, (p.until - s.time) / (p.until - p.at)) : s.mechanic.charge;
    sub = p ? (s.time < p.goAt ? '줄 서는 중' : p.doc === 'plough' && s.time >= p.backAt ? '물러나는 중' : p.doc === 'wall' ? '버티는 중' : '밀고 나가는 중') : ready ? '나아갈 쪽 고르기' : `다시 줄 서기 ${Math.floor(s.mechanic.charge * 100)}%`;
    onClick = () => { if (!ready) { onToast(p ? '이미 줄을 서서 나아가고 있습니다' : `줄을 다시 세우는 중입니다 (${Math.floor(s.mechanic.charge * 100)}%)`); return; } onAim(); };
  } else if (m.type === 'windCall') {
    // 5.190 타마르 바람 부르기: 막대 하나. 바람이 부는 동안은 남은 시간
    const w = s.winds?.find((q) => q.who === 'player');
    ready = s.mechanic.charge >= 1;
    fill = s.mechanic.charge;
    sub = w ? `바람 ${Math.max(0, Math.ceil(w.until - s.time))}초 남음` : ready ? '바람 보낼 쪽 고르기' : `바람 ${Math.floor(s.mechanic.charge * 100)}%`;
    onClick = () => { if (!ready) { onToast(`바람을 기다리는 중입니다 (${Math.floor(s.mechanic.charge * 100)}%)`); return; } onAim(); };
  } else if (m.type === 'aurora') {
    // 5.109 이바르 오로라: 모아 둔 오로라 칸 + 다음 오로라까지의 막대
    const n = auroraCharges(s, 'player'), up = s.curtains?.filter((c) => c.who === 'player' && !c.ult).length ?? 0;
    pips = { n, max: m.maxCharges, color: '#7ff0c4' };
    ready = n >= 1;
    fill = n >= m.maxCharges ? 1 : s.mechanic.charge;
    sub = n < 1 ? `다음 오로라 ${Math.floor(s.mechanic.charge * 100)}%` : up ? `장막 ${up}장이 서 있음` : '드리울 곳 고르기';
    onClick = () => { if (!ready) { onToast(`다음 오로라를 기다리는 중입니다 (${Math.floor(s.mechanic.charge * 100)}%)`); return; } onAim(); };
  } else if (m.type === 'pilgrimage') {
    // 5.108 비아토르 순례길: 모아 둔 이정표 칸 + 다음 이정표까지의 막대
    const n = wayCharges(s, 'player'), walking = s.units.filter((u) => u.controller === 'player' && u.hp > 0 && u.march).length;
    pips = { n, max: m.maxCharges, color: '#ffd08a' };
    ready = n >= 1;
    fill = n >= m.maxCharges ? 1 : s.mechanic.charge;
    sub = walking ? `${walking}명이 걷는 중` : n < 1 ? `다음 이정표 ${Math.floor(s.mechanic.charge * 100)}%` : '걸어갈 곳 고르기';
    onClick = () => { if (!ready) { onToast(`다음 이정표를 기다리는 중입니다 (${Math.floor(s.mechanic.charge * 100)}%)`); return; } onAim(); };
  } else if (m.type === 'medals') {
    // 5.107 하겐 훈장 수여: 모아 둔 훈장 칸 + 다음 훈장까지의 막대
    const n = medalCount(s, 'player');
    pips = { n, max: m.maxCharges, color: '#ffcf6b' };
    ready = n >= 1;
    fill = n >= m.maxCharges ? 1 : s.mechanic.charge;
    sub = n < 1 ? `다음 훈장 ${Math.floor(s.mechanic.charge * 100)}%` : '진급할 병사 고르기';
    onClick = () => { if (!ready) { onToast(`다음 훈장을 기다리는 중입니다 (${Math.floor(s.mechanic.charge * 100)}%)`); return; } onAim(); };
  } else if (m.type === 'gravity') {
    // 5.106 나디르 들어 올리기: 모아 둔 칸 + 충전 막대. 띄운 동안에는 남은 시간이 막대로 줄어든다
    const n = gravCharges(s, 'player'), h = heldOf(s, 'player');
    pips = { n, max: m.maxCharges, color: '#7fe9ff' };
    ready = !!h || n >= 1;
    fill = h ? Math.max(0, (h.until - s.time) / m.hang) : n >= m.maxCharges ? 1 : s.mechanic.charge;
    sub = h ? `던질 곳 고르기 ${Math.max(0, h.until - s.time).toFixed(1)}초` : n < 1 ? `힘 모으는 중 ${Math.floor(s.mechanic.charge * 100)}%` : '띄울 적 고르기';
    onClick = () => { if (!ready) { onToast(`다시 들어 올릴 힘을 모으는 중입니다 (${Math.floor(s.mechanic.charge * 100)}%)`); return; } onAim(); };
  } else if (m.type === 'sundial') {
    // 5.105 메리디아 해시계: 모아 둔 볕 칸 + 다음까지의 충전 막대 + 지금 정오인가
    const n = dialCharges(s, 'player'), d = dialOf(s, 'player'), noon = d ? Math.max(0, d.noonUntil - s.time) : 0;
    pips = { n, max: m.maxCharges, color: '#ffd27a' };
    ready = n >= 1;
    fill = n >= m.maxCharges ? 1 : s.mechanic.charge;
    sub = noon > 0 ? `정오 ${Math.ceil(noon)}초` : n < 1 ? `볕 모으는 중 ${Math.floor(s.mechanic.charge * 100)}%` : d ? '볕을 멈출 쪽 고르기' : '세울 곳 고르기';
    onClick = () => { if (!ready) { onToast(`다음 볕을 모으는 중입니다 (${Math.floor(s.mechanic.charge * 100)}%)`); return; } onAim(); };
  } else if (m.type === 'lullaby') {
    // 5.104 레테 자장가: 모아 둔 자장가 칸 + 다음까지의 충전 막대 + 지금 잠든 적 수
    const n = songCharges(s, 'player'), z = sleepers(s).length;
    pips = { n, max: m.maxCharges, color: '#b8c4ff' };
    ready = n >= 1;
    fill = n >= m.maxCharges ? 1 : s.mechanic.charge;
    sub = z ? `잠든 적 ${z}` : n >= 1 ? '부를 곳 고르기' : `목 고르는 중 ${Math.floor(s.mechanic.charge * 100)}%`;
    onClick = () => { if (!ready) { onToast(`다음 자장가를 준비하는 중입니다 (${Math.floor(s.mechanic.charge * 100)}%)`); return; } onAim(); };
  } else if (m.type === 'vents') {
    // 5.103 벨켄 화구: 틀 힘 칸(모아 둔 수) + 다음 힘까지의 충전 막대 + 튼 화구마다 지금 압력
    const n = ventCharges(s, 'player'), vs = ventsOf(s, 'player');
    pips = { n, max: m.maxCharges, color: '#ff9a4a' };
    ready = ventReady(s, 'player');
    fill = n >= m.maxCharges ? 1 : s.mechanic.charge;
    sub = vs.length ? `압력 ${vs.map((v) => Math.floor(v.p * 100)).join(' · ')}%` : n >= 1 ? '화구 열 곳 고르기' : `힘 모으는 중 ${Math.floor(s.mechanic.charge * 100)}%`;
    onClick = () => {
      if (!ready) { onToast(vs.length ? '화구가 아직 덜 찼습니다 (압력이 4분의 1 이상 차야 터뜨릴 수 있습니다)' : `화구를 틀 힘을 모으는 중입니다 (${Math.floor(s.mechanic.charge * 100)}%)`); return; }
      onAim();
    };
  } else if (m.type === 'stars') {
    // 5.102 라엘 별자리: 별 칸(모아 둔 수) + 다음 별까지의 충전 막대 + 떠 있는 수, 이어졌으면 지금 세기
    const n = starCharges(s, 'player'), up = starsOf(s, 'player').length, k = starPower(s, 'player');
    pips = { n, max: m.maxCharges, color: '#c9d4ff' };
    ready = n >= 1;
    fill = n >= m.maxCharges ? 1 : s.mechanic.charge;
    sub = k > 0 ? `별자리 세기 ${Math.round(k * 100)}%` : `뜬 별 ${up}/${maxStars(s, m, 'player')}`;
    onClick = () => {
      if (!ready) { onToast(`별을 모으는 중입니다 (다음 별 ${Math.floor(s.mechanic.charge * 100)}%)`); return; }
      onAim();
    };
  } else if (m.type === 'phaseShift') {
    // 5.34 야누 층 바꾸기: 충전 막대 + 왼쪽 위 지금 층. 다 차면 눌러(조준 없음) 내 쌍둥이 병력 모두 바꾼다
    const n = swappable(s, 'player').length;
    layerTag = mainLayer(s, 'player');
    fill = s.mechanic.charge;
    ready = s.mechanic.charge >= 1 && n > 0;
    title = m.name;
    sub = s.mechanic.charge < 1 ? `충전 ${Math.floor(s.mechanic.charge * 100)}%` : n ? `바꿀 병력 ${n}` : '바꿀 병력 없음';
    if (worldsOf(s, 'player')) sub = '두 세계의 행군 중';
    onClick = () => {
      if (!ctx) return;
      const r = useShift(s, ctx, 'player');
      if (r.ok) { onToast(`층을 바꿨습니다. ${r.n}기가 ${mainLayer(s, 'player') === 'shade' ? '그늘의 층(원거리)' : '빛의 층(근접)'}으로 섰습니다`); return; }
      if (r.reason === 'charge') onToast(`층 바꾸기 충전 중입니다 (${Math.floor(s.mechanic.charge * 100)}%)`);
      else onToast('바꿀 병력이 없습니다. 숨은 쌍둥이가 살아 있는 야누의 병력만 바꿀 수 있습니다');
    };
  } else if (m.type === 'forge') {
    // 5.33 포르낙스 별의 용광로: 별 조각 수 + 다음 벼림(알아서 고를 병력) 값까지 찬 막대. 누르면 벼릴 병력을 고르고, 길게 누르면 알아서 벼린다
    const n = shardsOf(s, 'player');
    const u = autoForgeTarget(s, 'player');
    const cost = u ? forgeCostOf(s, 'player', m, u) : m.costPer;
    shardTag = `${Math.floor(n)}`;
    ready = n + 1e-9 >= cost && !!u;
    fill = Math.min(1, n / Math.max(1, cost));
    title = `별 조각 ${Math.floor(n)}`;
    const army = fxDoctrine(s) === 'army'; // 포르낙스 「두루 벼리기」 교리: 군 단계
    const nextTier = army ? (s.mechanic.forgeArmy ?? 0) + 1 : (u?.forgeTier ?? 0) + 1;
    sub = u ? `다음 ${cost} · ${army ? '군 ' : ''}${nextTier}단계` : '벼릴 병력 없음';
    onClick = () => {
      if (!u) { onToast('벼릴 내 병력이 없습니다'); return; }
      if (n + 1e-9 < cost) { onToast(`별 조각이 모자랍니다 (${Math.floor(n)}/${cost}). 내 병력 곁에서 적이 쓰러지면 조각이 생깁니다`); return; }
      onAim();
    };
    onHold = () => {
      const r = autoForge(s, 'player');
      if (r.ok) { onToast(army ? `군 전체를 ${nextTier}단계로 벼렸습니다` : `${unitById.get(u!.defId)?.name ?? '병력'} ${nextTier}단계로 벼립니다`); return; }
      onToast(r.reason === 'shards' ? `별 조각이 모자랍니다 (${Math.floor(n)}/${cost})` : '벼릴 병력이 없습니다');
    };
  } else if (m.type === 'tempo') {
    // 5.32 토니카 박자: 왼쪽 위 네 점(한 마디, 첫 점이 강박) + 악장 바꾸기 충전 막대. 누르면 위쪽 띠에서 악장·포르티시모를 고른다
    const mv = movementOf(s, 'player');
    const ff = fortissimoReady(s, 'player');
    const ffLeft = s.mechanic.tempoFfLeft ?? 0;
    beats = { at: beatInBar(s.time), all: !!requiemOf(s, 'player') };
    fill = s.mechanic.charge;
    const pace = s.loadout.doctrineId === 'tn_docAccent'; // 「점점 빠르게」 교리: 악장을 바꿀 수 없다
    ready = (s.mechanic.charge >= 1 && !pace) || ff;
    title = MOVEMENT_LABEL[mv];
    const ffText = ffLeft > 0 ? '포르티시모 울리는 중' : ff ? '포르티시모 준비' : `포르티시모 ${Math.floor((s.mechanic.tempoFf ?? 0) * 100)}%`;
    // 5.198.11 둘 다 차면 한마디로 줄인다 (1024 너비에서 글 끝이 단추 모서리에 닿았다)
    sub = !pace && ff && ffLeft <= 0 && s.mechanic.charge >= 1 ? `악장과 포르티시모 준비${roundArmed(s) ? ' · 돌림노래' : ''}` : `${pace ? `${paceOf(s)}겹` : s.mechanic.charge >= 1 ? '바꾸기 가능' : `${Math.floor(s.mechanic.charge * 100)}%`} · ${ffText}${roundArmed(s) ? ' · 돌림노래' : ''}`;
    onClick = () => {
      if (!ready && pace) { onToast(`알레그로로 고정됩니다(점점 빠르게 교리). 포르티시모 ${Math.floor((s.mechanic.tempoFf ?? 0) * 100)}%`); return; }
      if (!ready) { onToast(`악장 바꾸기 충전 중입니다 (${Math.floor(s.mechanic.charge * 100)}%). 포르티시모 ${Math.floor((s.mechanic.tempoFf ?? 0) * 100)}%`); return; }
      onAim();
    };
  } else if (m.type === 'lightningNet') {
    // 5.23 실라 번개 그물: 충전 막대 + 이어진 실 수. 조준 없이 바로 켠다
    const n = edgeCount(s);
    const live = netOn(s, 'player');
    fill = s.mechanic.charge;
    ready = s.mechanic.charge >= 1 && n > 0 && !live;
    title = m.name;
    sub = live ? '번개 그물 타는 중' : s.mechanic.charge < 1 ? `충전 ${Math.floor(s.mechanic.charge * 100)}% · 실 ${n}` : n ? `이어진 실 ${n}가닥` : '이어진 실 없음';
    onClick = () => {
      const r = releaseNet(s);
      if (r.ok) { onToast(`번개 그물! 신경 실 ${r.edges}가닥이 ${m.duration}초 동안 번개로 탑니다`); return; }
      if (r.reason === 'charge') onToast(live ? '번개 그물이 타고 있습니다' : `번개 그물 충전 중입니다 (${Math.floor(s.mechanic.charge * 100)}%)`);
      else onToast(`이어진 신경 실이 없습니다. 내 병력을 서로 ${NERVE_REACH + (s.loadout.doctrineId === 'sl_docPulse' ? 60 : 0)} 안에 모아 두세요`);
    };
  } else if (m.type === 'hand') {
    // 5.101 리코 패 돌리기: 이름 옆에 다음 장에 깨질 확률, 아래 여섯 칸에 가진 패. 조준 없이 바로 편다
    const hand = handOf(s), doc = rkDocOf(s, 'player'), odds = Math.round(bustChance(s) * 100);
    const bust = s.mechanic.bustAt !== undefined && s.time - s.mechanic.bustAt < 1.6;
    cards = { hand, bust };
    fill = s.mechanic.charge;
    ready = hand.length > 0;
    title = doc === 'quick' ? '빠른 손' : bust ? '판 깨짐!' : hand.length ? `펴기 ×${hand.length + (doc === 'high' ? HIGH_BONUS : 0)}` : m.name;
    sub = doc === 'quick' ? '들어오는 대로 폄' : hand.length ? doc === 'pair' ? '겹치면 두 배' : `깨질 확률 ${odds}%` : '패 기다리는 중';
    onClick = () => {
      if (!ctx) return;
      if (doc === 'quick') { onToast(`패가 들어오는 대로 자동으로 폅니다(빠른 손 교리). 한 장이 ${QUICK_POWER}장 세기입니다`); return; }
      const r = layHand(s, ctx);
      if (r.ok) { onToast(`패 ${r.n}장을 폈습니다: ${hand.map((k) => CARD_NAME[k]).join(' · ')}`); return; }
      onToast(r.reason === 'noTarget' ? '패를 받을 병력이 없습니다' : `아직 가진 패가 없습니다. ${Math.round(m.deal)}초마다 한 장씩 자동으로 들어옵니다`);
    };
  } else if (m.type === 'scales') {
    // 5.15 아우레아 천칭: 두 접시를 따로 보이고, 가득 찬 접시를 누르면 비운다 (둘 다 찼으면 둘 다)
    const p = pansOf(s);
    const l = p ? Math.min(1, p.left / p.cap) : 0, r = p ? Math.min(1, p.right / p.cap) : 0;
    const fullL = l >= 1 - 1e-9, fullR = r >= 1 - 1e-9;
    pans = { l, r, restL: !!p && s.time < p.leftAt, restR: !!p && s.time < p.rightAt };
    ready = fullL || fullR;
    title = fullL && fullR ? '양쪽 비우기' : fullL ? '왼쪽 비우기' : fullR ? '오른쪽 비우기' : m.name;
    sub = `좌 ${Math.floor(l * 100)}% · 우 ${Math.floor(r * 100)}%`;
    onClick = () => {
      if (!ctx) return;
      const res = releaseScales(s, ctx);
      if (res.ok) {
        const parts = [res.left ? (s.loadout.doctrineId === 'au_docMercy' ? '왼쪽: 나를 친 적에게 빛으로 되갚음' : `왼쪽: 아군 회복 ${Math.round(m.heal * 100)}% · 보호막`) : '', res.right ? `오른쪽: 가장 무거운 적 ${m.targets}기에 빛` : ''].filter(Boolean);
        onToast(`천칭을 비웠습니다. ${parts.join(' / ')}`);
        return;
      }
      if (res.reason === 'noTarget') onToast(fullL ? '아직 되갚을 적이 없습니다. 나를 친 적이 살아 있을 때 비우세요' : '오른쪽 접시를 비울 적이 없습니다');
      else onToast(`접시가 아직 차지 않았습니다 (왼쪽 ${Math.floor(l * 100)}% · 오른쪽 ${Math.floor(r * 100)}%). 받은 피해는 왼쪽, 준 피해는 오른쪽에 쌓입니다`);
    };
  } else if (m.type === 'reassemble') {
    const n = s.mechanic.wrecks?.length ?? 0;
    title = '재조립';
    fill = s.mechanic.charge;
    ready = s.mechanic.charge >= 1 && n > 0;
    sub = s.mechanic.charge < 1 ? `충전 ${Math.floor(s.mechanic.charge * 100)}% · 잔해 ${n}` : n ? `잔해 ${n}기 대기` : '잔해 없음';
    onClick = () => {
      if (s.mechanic.charge < 1) { onToast('재조립 충전 중입니다'); return; }
      if (!n) { onToast('다시 세울 잔해가 없습니다. 내 병력이 쓰러지면 그 자리에 잔해가 남습니다'); return; }
      onAim();
    };
  }

  const art = heardArt ?? paintedIcon(`mech_${s.loadout.mainCommanderId}`);
  const handRow = cards && (
  // 5.101 가진 패: 들어온 순서대로 색 칸에 그림, 빈자리는 테두리만
  <span aria-label={cards.hand.length ? `가진 패: ${cards.hand.map((k) => CARD_NAME[k]).join(', ')}` : '가진 패 없음'} style={S.hand}>
    {Array.from({ length: CARD_KINDS.length }, (_, i) => {
      const k = cards!.hand[i];
      return <span key={i} style={{ ...S.card, background: k ? CARD_COLOR[k] : 'transparent', borderColor: k ? CARD_COLOR[k] : cards!.bust ? '#ff6a5a' : 'rgba(255,255,255,0.28)' }}>{k && <CardGlyph kind={k} size={10} />}</span>;
    })}
  </span>
  );
  // 5.135 칸이 넷 이상이면 그림을 넘어 이름을 가리므로 상태 글 아래 줄에 놓는다
  const pipRow = art && pips && pips.max > 3 ? (
    <span aria-hidden style={{ display: 'flex', gap: 4, padding: '2px 1px 3px' }}>
      {pips.max > 6 ? ( // 시구르의 나이테처럼 여섯을 넘으면 막대로
        <span style={{ width: 84, height: 5, margin: '1px 0', background: 'rgba(255,255,255,0.14)' }}>
          <span className="hud-bar" style={{ display: 'block', height: '100%', width: `${(pips.n / pips.max) * 100}%`, background: pips.color ?? '#f2d27a' }} />
        </span>
      ) : Array.from({ length: pips.max }, (_, i) => (
        <span key={i} style={{ ...S.pip, width: 6, height: 6, background: i < pips!.n ? (pips!.color ?? '#f2d27a') : 'transparent' }} />
      ))}
    </span>
  ) : null;

  return (
    <HoldButton className={`cbtn cut${hint && !aiming ? ' hint-pulse' : ''}`} ariaPressed={aiming} onTap={onClick} onHold={onHold} keyId="mechanic" keyHintStyle={{ top: 'auto', bottom: 5 }} ariaLabel={`${m.name}: ${title}${s.auto.mechanic ? ', 자동 사용 중' : ''}. 길게 누르면 ${m.type === 'forge' ? '알아서 벼리기' : '설명'}`}
      style={{
        ...S.btn,
        opacity: ready ? 1 : 0.92,
        ...((s.auto.mechanic && !art) || layerTag || (pips && !art) ? { paddingTop: 12 } : {}),
      }} state={aiming ? 'aim' : ready && (fill !== null || pans) ? 'ready' : undefined}>
      {s.auto.mechanic && !art && <span aria-hidden style={S.autoTag}>자동</span>}
      {art ? (
        // 5.0.1: 그림이 있으면 왼쪽에 그림, 오른쪽에 이름과 상태
        <span style={S.row}>
          <img src={art} alt="" aria-hidden draggable={false} style={{ ...S.art, filter: ready ? undefined : 'grayscale(0.6) brightness(0.7)' }} />
          <span style={S.col}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 14, lineHeight: cards ? 1.1 : undefined, fontWeight: 700, color: 'var(--accent)', whiteSpace: 'nowrap' }}>{title}
              {/* 5.185 이름 끝을 덮지 않게 이름 옆에 나란히 둔다 */}
              {s.auto.mechanic && <span aria-hidden style={{ ...S.autoTag, position: 'static' }}>자동</span>}
            </span>
            <span className="tnum" style={{ fontSize: 12, lineHeight: cards ? 1.1 : undefined, color: 'var(--ink-dim)', whiteSpace: 'nowrap', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis' }}>{sub}</span>
            {handRow}
            {pipRow}
          </span>
        </span>
      ) : (<>
        <span style={{ fontSize: 14, lineHeight: cards ? 1.1 : undefined, fontWeight: 700, color: 'var(--accent)', whiteSpace: 'nowrap' }}>{title}</span>
        <span className="tnum" style={{ fontSize: 12, lineHeight: cards ? 1.1 : undefined, color: 'var(--ink-dim)', whiteSpace: 'nowrap', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis' }}>{sub}</span>
        {handRow}
      </>)}
      {fill !== null && <span className="hud-bar" style={{ ...S.bar, width: `${fill * 100}%` }} />}
      {pips && !pipRow && (
        // 5.31 판결 칸: 모아 둔 판결은 금빛으로 찬 마름모, 빈 칸은 테두리만
        <span aria-hidden style={S.pips}>
          {Array.from({ length: pips.max }, (_, i) => (
            <span key={i} style={{ ...S.pip, background: i < pips!.n ? (pips!.color ?? '#f2d27a') : 'transparent', boxShadow: i < pips!.n ? `0 0 5px ${pips!.color ?? '#f2d27a'}` : undefined }} />
          ))}
        </span>
      )}
      {shardTag !== null && (
        // 5.33 별 조각: 왼쪽 위 작은 금빛 별
        <span aria-hidden style={{ ...S.pips, gap: 2, alignItems: 'center' }}>
          <span style={{ color: '#ffc85a', fontSize: 12, lineHeight: 1, textShadow: '0 0 5px #ff8a30' }}>★</span>
        </span>
      )}
      {layerTag && (
        // 5.34 지금 층: 빛(청록) · 그늘(자홍)
        <span aria-hidden style={{ ...S.pips, top: 2, fontSize: 12, fontWeight: 800, lineHeight: 1, padding: '1px 4px', borderRadius: 3,
          color: '#0c0f16', background: layerTag === 'light' ? '#7fe9ff' : '#ff6ad5', boxShadow: `0 0 6px ${layerTag === 'light' ? '#7fe9ff' : '#ff6ad5'}` }}>
          {layerTag === 'light' ? '빛' : '그늘'}
        </span>
      )}
      {beats && (
        // 5.32 박자: 한 마디 네 점. 첫 점(강박)은 크고, 지금 박이 밝게 켜진다. 레퀴엠 동안은 모든 점이 강박
        <span aria-hidden style={S.pips}>
          {Array.from({ length: 4 }, (_, i) => {
            const big = i === 0 || beats!.all, on = i === beats!.at;
            return <span key={i} style={{ ...S.beat, width: big ? 8 : 5, height: big ? 8 : 5, background: on ? '#e6fff8' : 'rgba(127,224,208,0.35)', boxShadow: on ? '0 0 6px #7fe0d0' : undefined }} />;
          })}
        </span>
      )}
      {pans && (<>
        {/* 5.15 천칭: 가운데 금 눈금에서 왼쪽 접시는 왼쪽으로, 오른쪽 접시는 오른쪽으로 찬다 */}
        <span aria-hidden className="hud-bar" style={{ ...S.bar, left: 'auto', right: '50%', height: 4, width: `${pans.l * 50}%`, background: 'var(--accent)', opacity: pans.restL ? 0.45 : 1 }} />
        <span aria-hidden className="hud-bar" style={{ ...S.bar, left: '50%', height: 4, width: `${pans.r * 50}%`, background: '#dff1ff', opacity: pans.restR ? 0.45 : 1 }} />
        <span aria-hidden style={{ position: 'absolute', left: 'calc(50% - 1px)', bottom: 0, width: 2, height: 7, background: '#ffe7a0' }} />
      </>)}
    </HoldButton>
  );
}

const S = {
  btn: {
    flex: '0 1 auto', pointerEvents: 'auto', position: 'relative', overflow: 'hidden', display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', alignContent: 'center', justifyItems: 'center',
    gap: 1, minHeight: 52, minWidth: 'clamp(84px, 7.6vw, 100px)', padding: '0 8px',
  },
  bar: { position: 'absolute', left: 0, bottom: 0, height: 3, background: 'var(--accent)' },
  row: { display: 'flex', alignItems: 'center', gap: 7, minWidth: 0, maxWidth: '100%' },
  col: { display: 'grid', gap: 1, justifyItems: 'start', minWidth: 0 },
  art: { width: 34, height: 34, borderRadius: 6, objectFit: 'cover', flex: 'none', transition: 'filter 0.2s' },
  hand: { display: 'flex', gap: 2, height: 13, marginBottom: 2 },
  card: { width: 12, height: 13, borderRadius: 3, border: '1px solid', boxSizing: 'border-box', display: 'grid', placeItems: 'center', color: '#14120e' },
  pips: { position: 'absolute', top: 4, left: 5, display: 'flex', gap: 4 },
  pip: { width: 7, height: 7, transform: 'rotate(45deg)', border: '1px solid #f2d27a' },
  beat: { borderRadius: '50%', alignSelf: 'center', transition: 'background 0.08s' },
  autoTag: { position: 'absolute', top: 2, right: 3, fontSize: 12, fontWeight: 800, lineHeight: 1, padding: '2px 4px', color: '#0d121b', background: 'var(--accent)' },
} satisfies Record<string, CSSProperties>;

/** 길게 눌러 여는 설명 카드 내용 (3.36.2): 사령관 이름 · 장치 이름, 장치 설명, 쓰는 법 */
/** (4.26) 자동 사용을 켤 수 있는 장치인가 (망령 일으키기는 원래 저절로 된다) */
export const mechanicAutoable = (s: BattleState) => { const m = mechanicOf(s); return !!m && m.type !== 'raiseDead'; };

export function mechanicInfo(s: BattleState, auto?: boolean): { kind: 'mechanic'; title: string; body: string; how: string; auto?: boolean; art?: string } | null {
  const m = mechanicOf(s);
  const c = commanderById.get(s.loadout.mainCommanderId);
  if (!m) return null;
  const how = m.type === 'raiseDead' ? '누르지 않아도 자동으로 작동합니다. 버튼에는 지금 싸우고 있는 망령 수가 표시됩니다'
    : m.type === 'siegeMode' ? '공성 병종을 고른 뒤 버튼을 누르면 자리를 잡고, 다시 누르면 풀립니다'
    : m.type === 'duel' ? `벨로 곁에 적이 있을 때 누르면 가장 강한 적(보스·큰 적 먼저)과 ${m.duration}초 동안 결투합니다 (조준 없음). 이기면 대기시간 절반을 돌려받습니다`
    : m.type === 'brawl' ? `자르칸 곁(${m.grabRange} 안)에 적이 있을 때 누르면 가장 큰 적을 붙잡아 적이 가장 많이 모인 쪽으로 던집니다 (조준 없음). 보스는 메칩니다. 버튼의 투지 숫자는 주먹으로 맞힐 때마다 오르고, 궁극기 대맥동을 세게 만듭니다`
    : m.type === 'scrapGrab' ? `막대가 다 차고 거신 곁(${m.pickRadius} 안)에 고철 더미가 있으면 누릅니다 (조준 없음). 버튼의 숫자는 지금 끌어올 수 있는 고철 무게입니다`
    : m.type === 'tanker' ? `막대가 다 차면 눌러서 급유선을 띄웁니다 (조준 없음). 비행 편대 한가운데에 떠서 ${m.duration}초 동안 따라다닙니다`
    : m.type === 'overdrive' ? (lxDoctrine(s) === 'heat' ? '출력 막대가 다 차면 눌러서 폭주시키고, 다시 누르면 식힙니다 (과열 운전 교리). 열이 가득 차면 강화복이 멈춰 섭니다'
      : `출력 막대가 다 차면 눌러서 ${m.duration}초 동안 폭주시킵니다 (조준 없음). 적 곁에서 싸우면 빨리 찹니다`)
    : m.type === 'phaseDash' ? (m.chill ? `막대가 다 차면 버튼을 누른 뒤 ${c?.hero?.callName ?? ''} 곁(${m.maxDistance} 안)의 한 곳을 누릅니다. ${josa(c?.hero?.callName ?? '', '이/가')} 그곳까지 내달리며 길 위의 적을 꿰뚫고 얼립니다. 더 먼 곳을 누르면 걸어가다 닿는 거리에서 내달립니다` : `막대가 다 차면 버튼을 누른 뒤 이온 곁(${m.maxDistance} 안)의 한 곳을 누릅니다. 이온이 그곳으로 건너뛰며 길 위의 적을 벱니다. 더 먼 곳을 누르면 걸어가다 닿는 거리에서 건너뜁니다`)
    : m.type === 'descent' ? `막대가 다 차면 버튼을 누른 뒤 엑스마키나 곁(${m.maxDistance} 안)의 한 곳을 누릅니다. ${m.rise}초 동안 하늘로 솟았다가 그곳에 내리꽂혀 주변(${m.radius})의 적을 멈추고 아군을 회복시킵니다`
    : m.type === 'soulHarvest' ? `막대가 다 차면 버튼을 누른 뒤 카론 곁(${m.castRange} 안)의 한 곳을 누릅니다. 그 주변의 내 병력 가운데 약한 것부터 ${m.maxUnits}기를 바칩니다`
    : m.type === 'bulkhead' ? `막대가 다 차면 버튼을 누른 뒤 마르타 곁(${m.maxDistance} 안)의 한 곳을 누릅니다. 마르타가 달려가 폭 ${Math.round(m.width)}의 벽을 ${m.hold}초 동안 세웁니다. 벽을 세워 둔 동안 버튼을 다시 누르면 바로 벽째 밀고 나가 닿은 적에게 피해 ${Math.round(m.dmgMin)}~${josa(String(Math.round(m.dmgMax)), '을/를')} 줍니다(많이 막았을수록 큼). 다음 벽은 이 벽이 끝난 뒤부터 ${Math.round(m.recharge)}초 동안 충전합니다`
    : m.type === 'echoStake' ? `막대가 다 차면 버튼을 누른 뒤 아군 곁(${m.maxDistance} 안)을 눌러 말뚝을 박습니다(최대 ${m.maxStakes}개, 넘으면 가장 오래된 것이 무너짐). 말뚝 주변(${m.radius})의 적은 받는 피해가 ${Math.round(m.vuln * 100)}% 늘고 숨지 못하며, 테레스는 그 적에게 더 멀리 닿습니다`
    : m.type === 'scales' ? `버튼 아래 막대 두 줄: 가운데에서 왼쪽으로 차는 것이 왼쪽 접시(내 병력이 받은 피해), 오른쪽으로 차는 것이 오른쪽 접시(아군이 준 피해)입니다. 버튼의 '좌 ○% · 우 ○%'도 같은 뜻입니다. 접시가 가득 차면(${m.capacity}) 버튼을 눌러 비웁니다 (조준 없음, 둘 다 찼으면 둘 다). 비운 접시는 ${m.rest}초 동안 흐리게 보이며 쌓이지 않습니다`
    : m.type === 'lightningNet' ? `막대가 다 차면 버튼을 누릅니다 (조준 없음). ${m.duration}초 동안 지금 이어진 모든 신경 실이 번개가 되어, 실 위를 지나거나 실에 걸친 적이 초당 ${Math.round(m.dps)} 피해를 받습니다. 신경 실은 서로 160 안에 있는 내 병력끼리 자동으로 이어지며(거대 직조충은 260), 실 한 가닥마다 받는 피해가 줄어듭니다(4가닥까지). 병력을 적이 지나갈 길목에 벌려 세우면 그물이 넓어집니다`
    : m.type === 'crystalChain' ? `막대가 다 차면 버튼을 누릅니다 (조준 없음). 지도 위 잠식된 적이 모두 결정으로 터져 겹마다 ${Math.round(m.perStack)} 피해를 받고(보스는 60%), 겹의 절반이 곁(${Math.round(m.spreadRadius)})의 다른 적에게 번집니다. 잠식은 에반의 병력이 칠 때마다 1겹씩(최대 10) 쌓이고, 10겹이면 받는 피해가 15% 늘어납니다. 8초 동안 맞지 않으면 사라집니다`
    : m.type === 'shed' ? `버튼 왼쪽 위 칸이 모아 둔 탈피입니다(${m.maxCharges}개까지, ${Math.round(m.recharge)}초마다 1개씩 충전). 탈피가 있을 때 버튼을 누른 뒤 다친 병력이 모인 곳을 누릅니다. 빛 원(${Math.round(m.radius)}) 안의 체력 ${Math.round(m.hpBelow * 100)}% 아래 내 병력이 허물을 벗고 체력이 최대 체력의 ${Math.round(m.healTo * 100)}%까지 차오릅니다(넘으면 그대로, ${m.hasteFor}초 동안 이동 +${Math.round(m.haste * 100)}%). 벗은 자리마다 허물이 남습니다(체력은 그 병력의 ${Math.round(m.huskHp * 100)}%, ${m.huskLife}초, 지도 전체 ${m.maxHusks}개). 주변(${m.lure})의 적은 허물을 먼저 칩니다(보스 제외). 허물이 깨지면 주변(${m.poisonRadius})에 독 가루가 ${m.poisonFor}초 동안 남아 적에게 초당 ${Math.round(m.poisonDps)} 피해를 줍니다. 버튼의 '허물 ○'이 지도 위 허물 수입니다`
    : m.type === 'garden' ? `버튼 왼쪽 위 칸이 모아 둔 씨앗입니다(${m.maxCharges}개까지, ${Math.round(m.recharge)}초마다 1개씩 충전). 씨앗이 있을 때 버튼을 누른 뒤 내 병력 곁(${Math.round(m.maxDistance)} 안)의 땅을 누르면 씨앗을 심습니다. 식물은 ${m.maxPlants}그루까지(넘으면 가장 먼저 심은 것이 시듦)이고 시간이 지나며 자랍니다. 싹(${m.sproutTime}초)은 주변 ${Math.round(m.healRadius)}의 아군을 초당 ${Math.round(m.sproutHeal * 1000) / 10}% 회복시킵니다. 덤불(${m.bushTime}초)은 주변 ${Math.round(m.thornRadius)}의 적을 ${Math.round(m.thornSlow * 100)}% 느리게 하고 가시로 초당 ${m.thornDps} 피해를 줍니다. 나무(${m.treeTime}초)는 ${m.fruitEvery}초마다 ${m.fruitRange} 안의 적에게 열매를 던져 주변(${m.fruitSplash})에 ${Math.round(m.fruitDamage)} 피해를 주고, 주변 아군을 초당 ${Math.round(m.treeHeal * 1000) / 10}% 회복시킵니다. 식물은 적이 부술 수 있지만 적은 다른 표적이 없을 때 노립니다. 아군 전열 바로 뒤에 심으세요`
    : m.type === 'avalanche' ? `버튼 왼쪽 위 칸이 모아 둔 눈덩이입니다(${m.maxCharges}개까지, ${Math.round(m.recharge)}초마다 1개씩 충전). 눈덩이가 있을 때 버튼을 누른 뒤 굴릴 쪽을 누릅니다. 그쪽에 가장 가까운 내 병력 앞에서 눈덩이가 굴러갑니다(최대 ${Math.round(m.reach)}). 반경 ${m.startRadius}에서 ${m.growEvery} 굴러갈 때마다 1씩 커지고(최대 ${m.maxRadius}), 닿은 적은 ${m.damage}~${Math.round(m.maxDamage)} 피해를 받습니다. 일반·경량 적은 ${m.maxHeld}기까지 말려 들어가 초당 ${Math.round(m.heldDps)} 피해를 받다가, 멈추거나 부서지면 ${m.release}초 얼어붙은 채 풀려납니다. 정예·중장갑은 밀리고, 보스는 눈덩이를 멈춥니다(보스 피해 ${m.bossDamage} × 크기/${m.maxRadius}). 바위에 부딪히면 주변 ${m.crashRadius}에 냉기가 터져 ${m.crashDamage} 피해를 줍니다. 이미 얼어붙은 적을 말면 피해가 ${m.frozenMul}배입니다. 멀리 있는 적 무리를 노리면 가는 동안 커집니다`
    : m.type === 'axeThrow' ? `막대가 다 차면(${Math.round(m.recharge)}초) 버튼을 누른 뒤 시구르 곁(${Math.round(m.maxDistance)} 안)의 땅을 누르세요. 도끼가 날아가 꽂히며 주변(${Math.round(m.radius)})에 피해 ${josa(String(Math.round(m.damage)), '을/를')} 줍니다. 꽂혀 있는 동안 버튼을 다시 누르면 조준 없이 곧장 돌아오며 길의 적을 모두 베어 피해 ${josa(String(Math.round(m.backDamage)), '을/를')} 주고 ${m.freeze}초 얼립니다. 도끼가 없는 동안 시구르는 맨주먹이라 약하지만 빠릅니다.`
    : m.type === 'maskDance' ? `막대가 다 차면(${Math.round(m.recharge)}초) 누르세요. 조준 없이 바로 다음 탈로 바꿔 씁니다. 차례는 늘 붉은 탈, 검은 탈, 흰 탈입니다. 쓰고 있는 동안 무영 곁(${Math.round(m.radius)} 안)의 아군이 붉은 탈이면 공격력 +${Math.round(m.attack * 100)}%, 검은 탈이면 받는 피해 -${Math.round(m.guard * 100)}%, 흰 탈이면 초당 체력 ${(m.mend * 100).toFixed(1)}% 회복을 받습니다. 바꾸는 순간에는 새 탈이 주변(${Math.round(m.burstRadius)})에 한 번 울립니다. 이름 아래 칸은 신명입니다.`
    : m.type === 'deadeye' ? `막대가 다 차면(${Math.round(m.recharge)}초) 버튼을 누른 뒤 카야 곁(${Math.round(m.maxDistance)} 안)의 적을 누릅니다. 카야가 ${m.aim}초 겨눈 뒤 장갑을 무시하는 한 발(피해 ${Math.round(m.damage)} + 잃은 체력의 ${Math.round(m.missing * 100)}%, 보스는 ${Math.round(m.bossMul * 100)}%)을 쏩니다. 쏠 수 있을 때는 한 발에 쓰러질 큰 적 위에 금빛 과녁이 뜹니다. 쓰러뜨리면 ${m.window}초 안에 다음 적을 바로 누를 수 있고, 모두 ${m.shots}발까지 이어집니다. 이름 아래 칸이 남은 총알입니다. 못 쓰러뜨리면 처음부터 다시 충전합니다.`
    : m.type === 'sporeFlock' ? `막대가 모은 꽃가루입니다(${m.capacity}까지). 버튼을 누른 뒤 지도를 누르면 홀씨 떼가 그곳으로 날아갑니다. 적 위에서는 1초마다 ${Math.round(m.dps)} 피해를 주며 꽃가루를 모으고, 적이 없는 아군 곁에서는 조금씩 풀어 회복시킵니다. 가득 찬 떼를 멀리 있는 아군에게 부르면 한꺼번에 쏟아져 최대 체력의 ${Math.round(m.burstHeal * 100)}%를 회복하고 ${m.burstSec}초 동안 공격력이 ${Math.round(m.burstAttack * 100)}% 오릅니다.`
    : m.type === 'boltDash' ? `막대가 다 차면(${Math.round(m.recharge)}초) 누르세요. 조준 없이 바로 달립니다. 라훈이 ${m.duration}초 동안 가까운 적 사이를 저절로 내달리며 스친 적마다 ${Math.round(m.graze)} 피해를 줍니다. 달리는 중에 다시 누르면 멈추면서 주변(${m.stopRadius})에 벼락이 터집니다. 많이 스칠수록 벼락이 셉니다. 적 한가운데를 지날 때 멈추세요`
    : m.type === 'boltRod' ? `막대가 다 차면(${Math.round(m.recharge)}초) 버튼을 누른 뒤 싸움터 가까운 땅을 누르세요. 피뢰침은 둘레(${m.gather})에서 아군의 번개가 옮겨붙을 때마다 하나씩 모읍니다. ${m.full}개가 모이면 ${m.reach} 안에서 적이 가장 뭉친 곳에 벼락이 떨어져 ${Math.round(m.damage)} 피해를 줍니다. ${m.max}개까지 세울 수 있고, 더 세우면 가장 오래된 것이 걷힙니다. 싸움터가 옮겨 가면 새로 세우세요`
    : m.type === 'placeSwap' ? `막대가 다 차면(${Math.round(m.recharge)}초) 버튼을 누른 뒤 아군을 누르세요. 거리에 상관없이 모스와 그 아군이 자리를 맞바꿉니다. 모스가 도착한 자리 주변(${Math.round(m.radius)})의 적은 ${Math.round(m.damage)} 피해를 받고 ${m.stun}초 동안 기절합니다. 빠져나온 아군은 체력을 ${Math.round(m.heal * 100)}% 되찾습니다. 건물이나 움직이지 못하는 병력과는 바꿀 수 없습니다`
    : m.type === 'writ' ? `버튼에 적힌 문장이 지금 명령입니다. 누르면 화면 위쪽에 「누구를」 셋과 「어떻게」 셋이 나오고, 고르는 즉시 모든 병력이 따릅니다. 처음 바꾼 뒤 3초 안에는 이어서 더 고칠 수 있고, 그다음에는 ${Math.round(m.recharge)}초(교리에 따라 다름) 동안 바꿀 수 없습니다. 손대지 않아도 같은 문장을 지키는 동안 공격력이 계속 쌓입니다. 땅을 누르면 띠가 닫힙니다.`
    : m.type === 'study' ? `막대가 다 차면(${Math.round(m.recharge)}초) 버튼을 누른 뒤 적을 누르세요. 그 적과 같은 종류에게 칼릭스의 병력이 ${Math.round(m.give * 100)}% 더 큰 피해를 주고, 받는 피해는 ${Math.round(m.guard * 100)}% 줄어듭니다. ${m.slots}종류까지 기억하고, 더 익히면 가장 오래된 것을 잊습니다. 익히는 순간 둘레(${m.gasp})의 같은 종류가 ${m.stun}초 동안 멈칫하므로, 이미 익힌 종류가 몰려들 때 다시 눌러도 좋습니다. 보스에게는 절반만 통합니다`
    : m.type === 'pour' ? `버튼을 누른 뒤 잔이나 물동이를 누르세요. 주변(220)의 같은 병력 ${plDocOf(s, 'player') === 'great' ? GREAT.count : MERGE}기가 큰 몸 하나로 합쳐집니다. 큰 몸을 누르면 다시 나뉘고 3초 동안 40% 빨라집니다. 적이 많으면 합쳐서 여럿을 함께 치고, 큰 몸이 많이 다치면 나누세요. ${Math.round((rechargeSeconds(s) ?? m.recharge) * 10) / 10}초마다 쓸 수 있습니다`
    : m.type === 'wear' ? (vcDocOf(s, 'player') === 'hollow' ? `버튼을 누른 뒤 아군 하나를 누르세요. 가까운 빈 갑옷(${m.reach} 안) 셋이 그 곁으로 달려가고, 5초 동안 받는 피해가 30% 줄어듭니다. ${Math.round((rechargeSeconds(s) ?? m.recharge) * 10) / 10}초마다 쓸 수 있습니다` : `버튼을 누른 뒤 아군 하나를 누르세요. 가까운 빈 갑옷(${m.reach} 안)이 달려가 감싸고, 입은 병력의 공격력이 ${Math.round(wornAttack(s, m, 'player') * 100)}% 늘어납니다. 갑옷의 체력이 먼저 닳고, 갑옷을 부순 공격도 안의 병력에게는 닿지 않습니다. 입은 병력을 다시 누르면 갑옷이 내려 남은 체력으로 따로 싸웁니다. 몸이 약하고 공격이 센 병력에게 입히는 것이 가장 좋습니다`)
    : m.type === 'coldRoom' ? `버튼의 숫자가 지금 침대에 누운 병력입니다. 막대가 다 차면(${Math.round(rechargeSeconds(s) ?? m.recharge)}초) 버튼을 누른 뒤 아군 주변(${m.reach})을 누르세요. 모두 체력 ${Math.round(wakeHp(s, m, 'player') * 100)}%로 깨어나고, ${m.boostSec}초 동안 공격력이 ${Math.round(wakeBoost(s, m, 'player', coldOf(s).beds.length) * 100)}% 늘어납니다(지금 누운 수 기준). 침대 ${bedCount(s, m, 'player')}개가 다 차면 그다음 병력은 담기지 않고 쓰러지니, 막대가 차면 오래 아끼지 마세요. 분신과 시간이 정해진 소환물은 담기지 않습니다`
    : m.type === 'mimic' ? `버튼에 보이는 그림과 이름이 지금 기억한 스킬입니다. 막대가 다 차면(${Math.round(rechargeSeconds(s) ?? m.recharge)}초) 버튼을 누른 뒤 쓸 곳을 누르세요. 아직 들은 스킬이 없으면 「외침」을 따라 합니다. 새 스킬이 쓰이면 기억이 바뀌니, 따라 하고 싶은 스킬이 나온 바로 뒤에 누르는 편이 좋습니다.`
    : m.type === 'phalanx' ? `막대가 다 차면(${Math.round(m.recharge)}초) 버튼을 누른 뒤 지도를 누르세요. 가장 가까운 병력 둘레(${m.gather})의 병력이 ${m.max}기까지 줄지어 서서, 누른 쪽으로 ${m.duration}초 동안 적을 밀며 나아갑니다. 밀리는 적은 초당 ${Math.round(m.dps)} 피해를 받습니다. 줄에 선 병력은 받는 피해가 ${Math.round(m.guard * 100)}% 줄어듭니다. 병력을 모아 둔 뒤 쓰면 줄이 넓어집니다`
    : m.type === 'windCall' ? `막대가 다 차면(${Math.round(m.recharge)}초) 버튼을 누른 뒤 지도를 누르세요. 가장 가까운 내 병력에게서 누른 쪽으로 폭 ${m.width}, 길이 ${m.length}의 바람길이 ${m.duration}초 동안 열립니다. 바람길 안의 아군은 ${Math.round(m.speed * 100)}% 빠르게 달리고 전기가 두 배로 쌓이며, 적은 ${Math.round(m.slow * 100)}% 느려집니다. 전기가 가득 찬 병력의 다음 공격은 곁의 적 둘에게 번개로 옮겨붙습니다. 후퇴할 때 뒤쪽으로 열어도 좋습니다`
    : m.type === 'aurora' ? `버튼 왼쪽 위 칸이 모아 둔 오로라입니다(${m.maxCharges}개까지, ${Math.round(m.recharge)}초마다 1개씩 충전). 버튼을 누른 뒤 내 병력과 적 사이를 누르면 길이 ${m.length}의 장막을 ${m.duration}초 동안 펼칩니다. 방향은 자동으로 정해집니다. 장막을 지나는 내 공격은 피해가 ${Math.round(m.boost * 100)}% 늘고, 적의 공격은 ${Math.round(m.guard * 100)}% 줄어듭니다. 장막에 닿은 적은 ${m.damage} 피해를 받고 ${m.freeze}초 동안 얼어붙습니다.`
    : m.type === 'pilgrimage' ? `버튼 왼쪽 위 칸이 모아 둔 이정표입니다(${m.maxCharges}개까지, ${Math.round(m.recharge)}초마다 1개씩 충전). 버튼을 누른 뒤 지도를 누르면 가장 가까운 무리(주변 ${m.gather})가 싸우지 않고 그곳까지 걸어갑니다. 걷는 동안 ${Math.round(m.speed * 100)}% 빠르고 받는 피해가 ${Math.round(m.guard * 100)}% 줄어듭니다. 닿으면 체력 ${Math.round(m.heal * 100)}%를 회복하고 걸음이 가득 찹니다. 걸음 하나마다 공격력이 ${Math.round(m.stepAttack * 100)}% 오르고, 걸음이 가득한 병력은 머리 위에 작은 등불이 켜집니다.`
    : m.type === 'medals' ? `버튼 왼쪽 위 칸이 모아 둔 훈장입니다(${m.maxCharges}개까지, ${Math.round(m.recharge)}초마다 1개씩 충전). 버튼을 누른 뒤 내 병사를 누르면 한 계급 오릅니다(상병, 하사, 상사). 오르는 순간 최대 체력의 ${Math.round(m.heal * 100)}%를 회복하고, 계급마다 공격력 ${Math.round(m.attack * 100)}%와 최대 체력 ${Math.round(m.hp * 100)}%가 늘고 받는 피해가 ${Math.round(m.guard * 100)}% 줄어듭니다. 상사 주변(${m.aura})의 전우는 공격 속도가 ${Math.round(m.haste * 100)}% 빨라집니다.`
    : m.type === 'gravity' ? `버튼 왼쪽 위 칸이 남은 횟수입니다(${m.maxCharges}번까지, ${Math.round(m.recharge)}초마다 1개씩 충전). 버튼을 누른 뒤 내 병력 곁(${Math.round(m.maxDistance)} 안)의 적을 누르면 주변(${Math.round(m.radius)})의 적이 ${m.hang}초 동안 공중에 뜹니다. 그동안 버튼을 다시 누르고 ${Math.round(m.reach)} 안의 땅을 고르면 그리로 던집니다. 피해는 기본 ${Math.round(m.base)}에 무게 하나마다 ${Math.round(m.perMass)}(보병 1·장갑 2·중장 3, 합쳐서 ${m.maxMass}까지)입니다. 던지지 않으면 제자리에 떨어지고 피해는 60%입니다.`
    : m.type === 'sundial' ? `버튼 왼쪽 위 칸이 모아 둔 볕입니다(${m.maxCharges}개까지, ${Math.round(m.recharge)}초마다 1개씩 충전). 버튼을 누른 뒤 내 병력 곁(${Math.round(m.maxDistance)} 안)을 누르면 해시계를 세우고, 볕 한 줄기가 ${m.turn}초에 한 바퀴씩 돌며 적을 초당 ${Math.round(m.burn)} 피해로 태웁니다. 볕에 든 아군은 공격 속도가 25% 빨라집니다. 해시계 안(${Math.round(m.reach)})을 누르면 볕이 그쪽에 ${m.noon}초 동안 멈추고 1.5배로 강해집니다. 해시계 밖을 누르면 옮겨 세웁니다.`
    : m.type === 'lullaby' ? `버튼 왼쪽 위 칸이 모아 둔 자장가입니다(${m.maxCharges}개까지, ${Math.round(m.recharge)}초마다 1개씩 충전). 버튼을 누른 뒤 내 병력 곁(${Math.round(m.maxDistance)} 안)을 누르면 주변(${Math.round(m.radius)})에 ${m.song}초 동안 자장가가 흐르고, 1초를 머문 적이 ${Math.round(m.sleep * 10) / 10}초 동안 잠듭니다. 잠든 적은 최대 체력의 30%만큼 직접 맞으면 깹니다. 보스와 길을 따라 달리는 적은 잠드는 대신 느려집니다.`
    : m.type === 'vents' ? `버튼 왼쪽 위 칸은 열 수 있는 화구 수입니다(${m.maxCharges}개까지, ${Math.round(m.recharge)}초마다 1개씩 충전). 버튼을 누른 뒤 내 병력 곁(${Math.round(m.maxDistance)} 안)의 빈 땅을 누르면 화구를 엽니다. 화구의 압력은 ${Math.round(m.fillTime)}초에 걸쳐 자동으로 차고, 버튼에 화구마다 지금 압력이 보입니다. 버튼을 누른 뒤 열어 둔 화구를 누르면 터뜨립니다. 가득 찼으면 주변(${Math.round(m.radius)})에 ${Math.round(m.damage)} 피해를 주고 어지럽게 하며, 덜 찼으면 좁고 약합니다.`
    : m.type === 'stars' ? `버튼 왼쪽 위 칸이 모아 둔 별입니다(${m.maxCharges}개까지, ${Math.round(m.recharge)}초마다 1개씩 충전). 버튼을 누른 뒤 내 병력 곁(${Math.round(m.maxDistance)} 안)을 누르면 별이 ${Math.round(m.life)}초 동안 뜹니다. 별 3개를 띄우면 별자리가 이어집니다. 안의 아군은 공격력이 ${Math.round(m.attack * 100)}% 오르고 받는 피해가 ${Math.round(m.guard * 100)}% 줄며, 적은 초당 ${Math.round(m.burn)} 피해를 받고 ${Math.round(m.slow * 100)}% 느려집니다. 작게 그리면 이 효과가 1.6배까지 강해지고 크게 그리면 0.6배까지 약해집니다. 버튼에 지금 세기가 보입니다.`
    : m.type === 'mirror' ? `버튼 왼쪽 위 칸이 모아 둔 거울판입니다(${m.maxCharges}개까지, ${Math.round(m.recharge)}초마다 1개씩 충전). 거울판이 있을 때 버튼을 누른 뒤 내 병력 곁(빛 원 안)의 땅을 누르면 거울판을 세웁니다(동시에 ${m.maxPlates}장, ${Math.round(m.duration)}초, 금 ${m.cracks}번이면 깨짐. 체력 막대가 남은 금입니다). 거울판 주변 ${m.guard} 안의 아군을 노린 적 원거리 공격은 거울판이 대신 받아 쏜 적에게 되돌립니다. 근접으로 거울판을 친 적은 ${m.dazzle}초 동안 이동·공격 속도 -${Math.round(m.dazzleSlow * 100)}%. 아군 원거리 공격이 거울판 곁의 적을 맞히면 +${Math.round(m.boost * 100)}%, ${m.bounceRange} 안의 다른 적에게 한 번 튀어 ${Math.round(m.bounceMul * 100)}% (빛 기둥 성상은 셋으로 갈라짐, 거울판마다 1초에 ${m.perSec}번). 적 궁수·포병이 많은 쪽, 아군 바로 앞에 세우세요`
    : m.type === 'phaseShift' ? `야누의 병력은 1기를 뽑으면 두 몸이 한 쌍으로 나옵니다: 앞에 선 몸(빛의 층, 근접·방어)과 숨은 몸(그늘의 층, 원거리). 숨은 몸은 맞지 않고 초당 최대 체력의 ${Math.round(m.hiddenRegen * 1000) / 10}%를 회복하며, 체력 막대 아래 얇은 막대가 숨은 몸의 체력입니다(청록 = 빛, 자홍 = 그늘). 막대가 다 차면(${Math.round(m.recharge)}초, 첫 사용은 전투 시작 ${Math.round(m.firstUse)}초 뒤) 버튼을 누릅니다 (조준 없음). 내 쌍둥이 병력 모두가 그 자리에서 짝과 바뀌고, 병력마다 주변(${Math.round(m.burstRadius)})의 적에게 위상 파열 ${Math.round(m.burstDamage)} 피해(같은 적은 ${m.burstMax}번까지). 버튼 왼쪽 위 '빛'·'그늘'이 지금 더 많이 서 있는 층입니다. 앞에 선 몸이 지쳤을 때, 또는 적이 가까이 달려들면 빛, 멀리서 쏘면 그늘로 바꾸세요. 한쪽 몸이 쓰러지면 남은 몸이 그 자리에 나와 계속 싸웁니다`
    : m.type === 'forge' ? `내 병력 곁(${Math.round(m.shardRange)} 안)에서 적이 쓰러지면 별 조각이 생깁니다(보통 ${m.shards.normal}, 정예 ${m.shards.elite}, 보스 ${m.shards.boss}). 버튼에 모은 조각 수가 보이고, 막대는 다음 벼림 값까지 얼마나 찼는지입니다. 버튼을 누른 뒤 벼릴 내 병력을 누르세요. 그 병력이 ${m.forgeTime}초 동안 그 자리에서 벼려지고(그동안 맞지 않음) 단계가 1 오릅니다. n단계 값은 ${m.costPer} × n 조각이고, 단계에는 끝이 없습니다. 단계마다 최대 체력 +${Math.round(m.perTier.hp * 100)}%, 공격력 +${Math.round(m.perTier.damage * 100)}%. ${m.armorTier}단계부터 받는 피해 -${Math.round(m.armor * 100)}%, ${m.flareTier}단계부터 공격마다 맞은 곳 주변(${Math.round(m.flareRadius)})에 ${Math.round(m.flareMul * 100)}% 불꽃, ${m.coreTier}단계부터 쓰러지면 한 번 체력 ${Math.round(m.coreRevive * 100)}%로 다시 일어섭니다. 머리 위 별이 단계입니다(큰 별 하나 = 5단계). 버튼을 길게 누르거나 조준 띠의 [알아서 고르기]를 누르면 단계가 가장 높은 병력(없으면 가장 비싼 병력)을 벼립니다. 한 병력을 꾸준히 키우면 영웅이 됩니다`
    : m.type === 'hand' ? `${Math.round(m.deal)}초마다 여섯 종류 패 가운데 한 장이 자동으로 들어와 버튼에 놓입니다. 버튼을 누르면 가진 패를 모두 폅니다 (조준 없음). 한 장의 세기는 편 장수만큼 커집니다: 세 장을 펴면 각각 세 배입니다. 한 장 기준으로 칼은 공격력 +${Math.round(m.attack * 100)}%, 방패는 받는 피해 -${Math.round(m.guard * 100)}%, 장화는 이동·공격 속도 +${Math.round(m.haste * 100)}%(셋 다 ${Math.round(m.duration)}초), 심장은 체력 ${Math.round(m.heal * 1000) / 10}% 회복, 동전은 자재 ${Math.round(m.coin)}, 폭탄은 내 병력 곁(${Math.round(m.bombRadius)})의 적에게 피해 ${Math.round(m.bomb)}. 같은 종류가 또 들어오면 판이 깨져 가진 패를 잃고, ${Math.round(m.bustKeep * 100)}% 세기로만 펴집니다. 다음 장에 깨질 확률이 버튼에 적힙니다. 보통은 석 장이나 넉 장에서 펴는 것이 이득입니다`
    : m.type === 'tempo' ? `누를 것 없이 박자가 흐릅니다. 버튼 왼쪽 위 네 점이 한 마디(3초)이고, 큰 첫 점이 강박입니다. 강박마다 내 병력 모두의 다음 공격이 ${Math.round((m.accent - 1) * 100)}% 강해집니다. 막대가 다 차면(${Math.round(m.recharge)}초) 버튼을 눌러 위쪽 띠에서 악장을 고르세요: 알레그로(공격 속도 +${Math.round(m.allegro.attackSpeed * 100)}%, 받는 피해 +${Math.round(m.allegro.taken * 100)}%) 또는 아다지오(받는 피해 -${Math.round(m.adagio.taken * 100)}%, 이동 속도 -${Math.round(m.adagio.slow * 100)}%, 초당 체력 ${Math.round(m.adagio.regen * 1000) / 10}% 회복). 포르티시모는 따로 ${Math.round(m.fortissimo.charge)}초에 차고, 울리면 ${m.fortissimo.beats}박 동안 박마다 토니카 병력 곁(${Math.round(m.fortissimo.radius)})의 적이 ${Math.round(m.fortissimo.damage)} 피해를 받습니다. 적이 토니카 병력 곁에 몰렸을 때 쓰세요`
    : m.type === 'verdict' ? `버튼 왼쪽 위 마름모가 모아 둔 판결입니다(${m.maxCharges}개까지, ${Math.round(m.recharge)}초마다 1개씩 충전). 판결이 있을 때 버튼을 누른 뒤 판결을 쓸 적을 누릅니다(아군 곁 ${m.maxDistance} 안, 누른 곳에서 가장 가까운 적, 시설 제외). ${m.duration}초 동안 그 적이 받는 피해가 ${Math.round(m.vuln * 100)}% 늘고, 시간이 다 되면 최대 체력의 ${Math.round(m.pct * 100)}%(보스 ${Math.round(m.bossPct * 100)}%)를 잃습니다. 봉인 서기·증거 제출이 쌓은 증거 한 겹마다 ${Math.round(m.evidencePer * 100)}%p 더(${m.evidenceMax}겹까지, 보스 절반). 판결이 내려지기 전에 그 적이 쓰러지면 곁(${Math.round(m.transferRadius)})의 다른 적에게 옮겨 갑니다. 체력 많은 큰 적에게 쓰고, 봉인 서기로 증거를 먼저 쌓아 두면 좋습니다`
    : m.type === 'railway' ? `막대가 다 차면 버튼을 누른 뒤 지도에서 두 점을 차례로 누릅니다(또는 한 번에 끌기). 첫 점은 아군 곁(${m.maxDistance} 안)이어야 하고, 선로는 ${Math.round(m.maxLength)}까지 깔립니다(더 멀면 잘림). 선로는 ${Math.round(m.duration)}초 동안 남으며 한 번에 1개만 깔 수 있습니다(새로 깔면 이전 선로는 사라짐). 무장 열차가 그 위를 오가며 곁(160)의 적을 쏘고(부서질 수 있음), 선로 위·곁(${m.buffWidth})의 내 병력은 이동 속도 +${Math.round(m.speedBuff * 100)}%. 증기 정비로 선로 곁(150)의 병력은 조금씩 회복됩니다. 싸움줄을 따라 깔면 열차가 앞줄을 오가며 쏘고, 기지에서 전선 쪽으로 깔면 병력이 빨리 달려갑니다`
    : m.type === 'droneSwarm' ? `막대가 다 차면 버튼을 누른 뒤 아군 곁(${m.maxDistance} 안)의 한 곳을 누릅니다. 모든 병력의 드론이 그곳에 모여 ${m.duration}초 동안 구조체로 싸웁니다. 드론이 많을수록 크고 강합니다(적어도 드론 ${m.minDrones}기 크기). 모여 있는 동안 병력의 드론은 쏘지 않고, 구조체가 흩어지거나 부서지면 돌아옵니다. 버튼의 숫자는 지금 병력에 붙은 드론 수입니다`
    : m.type === 'riftTrap' ? `막대가 다 차면 버튼을 누른 뒤 아군 곁(${m.maxDistance} 안)의 길목을 눌러 덫을 놓습니다(최대 ${m.maxTraps}개). 밟은 적은 삼켜져 출구로 굴러 나와 ${m.daze}초 어지럽습니다(덫마다 ${m.capacity}마리, 다 차면 ${m.reopen}초 닫힘). 큰 적·보스·정해진 길의 적은 느려지기만 합니다. 충전 중에 버튼을 누르거나 조준 띠의 [출구 옮기기]로 출구를 옮깁니다(${m.lock}초 잠김). 출구는 집결지의 사격장에 두세요`
    : m.type === 'wailingBell' ? `막대가 다 차면 버튼을 누른 뒤 아군 곁(${m.maxDistance} 안)을 눌러 종을 세웁니다(최대 ${m.maxBells}개). 세운 종을 지도에서 직접 누르거나, 충전 중에 버튼을 누르면 종이 울려 주변(${m.radius})의 적이 ${m.fear}초 동안 달아납니다. 종마다 ${m.ringCooldown}초 쉽니다`
    : m.type === 'dropBeacon' ? '버튼을 누른 뒤 지도에서 강하 지점을 고르세요. 충전 없이 언제든 바꿀 수 있습니다'
    : m.type === 'orbitalShip' ? `버튼을 누르면 화면 위쪽에 ${SHIP_ACTIONS.map((k) => `${SHIP_LABEL[k]}(${m[k].cost})`).join('·')}이 나옵니다. 하나를 고른 뒤 지도를 누르면, 표시된 자리에 잠시 뒤 내려옵니다. 포격은 어디든, 보급·방어막은 아군 곁에만 쓸 수 있습니다`
    : '아래 막대가 다 차면 버튼을 누른 뒤 지도에서 쓸 곳을 고르세요';
  return { kind: 'mechanic', art: paintedIcon(`mech_${s.loadout.mainCommanderId}`), title: `${c?.name ?? ''}의 고유 장치 · ${m.name}`, body: [m.description, doctrineNote(s)].filter(Boolean).join('\n\n'), how: endDot(how), ...(auto !== undefined ? { auto } : {}) };
}
