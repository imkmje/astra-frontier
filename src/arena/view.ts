/** 아레나 화면: 원작 입체 그림 층(Battle3D)에 아레나 상태를 넘기고, 그 위에 체력 막대·조준선·피해 숫자를 덧그린다 */
import { softenArrow, softenGenesis } from './genesislook';
import { ZONE_R } from './gate';
import type { Vector3 } from 'three';
import { sfx } from '../audio/sfx';
import { clampCamera } from '../engine/camera';
import { groundRingStyle } from '../engine/renderer';
import { spawnUnit } from '../engine/spawn';
import type { Camera, RenderOverlay, UnitState, Vec2, Viewport } from '../engine/types';
import type { Battle3D } from '../render3d/battle3d';
import { loadGfx } from '../store/gfx';
import { Citadel } from './citadel';
import { Props } from './props';
import { Scenery } from './scenery';
import { HomeFx } from './hero/home';
import { Finale, paceOf, shakeOf } from './finale';
import { CUT, CUT_LAG, UltCuts } from './ultcut';
import { UltFx } from './ultfx';
import { GroundFx } from './groundfx';
import { FogOfWar } from './fog';
import { drawLevel } from './gradefx';
import { coverFor, type Cover } from './grass';
import { MAP, TOWER_POS, ARENA_MISSION, BASE_BREAKS, BUSHES, CAMPS, bushAt, BASE_NAME, MAP_H, MAP_W, baseStage } from './map';
import { armMotions } from './motions';
import { loadRig } from './hero/rig';
import { SIGHT_KEY, savedSight, spanOf, type Sight } from './sight';
import { isPhone } from './phone';
import { dangers, gapTo, type Zone } from './danger';
import { Perches } from './perch';
import { deck, inView, isLow, shy, topBar, type Rect } from './shy';
import { Nudge } from './nudge';
import { FINISH, finishing } from './finish';
import { Numbers } from './numbers';
import { SLIM } from './hero/lean';
import { rehearse, type Act, type Pins } from './rehearse';
import { dimField, toolReady } from './coarse';
import { Den, beastsReady } from './hero/beasts';
import { crawlAt, crawling, gateOpen } from './gatecrawl';
import { isRisen, stirAt, willRise } from './risen';
import { closeShop, recallOrders } from './hero/smith';
import { loadTroops, reelsReady, Troops } from './hero/troops';
import { ahead, bespeak, Troupe, type Mood } from './hero/troupe';
import { DIM, cue, endLong, playCues, tendLong } from './audio';
import { OwnHits } from './soundmix';
import { Alarm } from './alarm';
import { SIGNALS, SIGNAL_CD, orderFor, signal } from './signals';
import { STEP, THEME, stepArena, towersLeft } from './sim';
import { Skirter, sidle } from './skirt';
import { navOf } from '../engine/nav';
import { GARDEN, STILL, segD2, shaded } from './ground';
import { Plant, disposeGarden, sway, type Stage } from './hero/garden';
import { BroodFx } from './broodfx';
import { away, marching, sieged } from './phase';
import { PhaseFx } from './phasefx';
import { BasicFx } from './basicfx';
import { cocoonOf, rooted } from './links';
import { LinksFx, Worms } from './linksfx';
import { mutated, skillNow } from './dread';
import { DreadFx, Swarm, dreadWord } from './dreadfx';
import { frozen, pansOf } from './elements';
import { ElementsFx, elementsWord } from './elementsfx';
import { OutpostFx, outpostWord } from './outpostfx';
import { HatchFx, Pups, dress, hatchWord } from './hatchfx';
import { Raised, RelicFx, haloOf, relicWord } from './relicfx';
import { TideFx, tideWord } from './tidefx';
import { SkywayFx } from './skywayfx';
import { MirrorsFx } from './mirrorsfx';
import { GangWatch, coachOn } from './coach';
import { BRIEF, LOW, MUTE, PlightWatch, PurseWatch, clearOfThumb, crowded, plightOf, type PlightNow } from './mystate';
import { cheerWord } from './brood';
import { gearWord } from './gear';
import { isLone, loneHit } from './lone';
import { HomeWatch, SOON, castBlock, castVoid, homeBlock, strikeVoid, sureCast, tellMe } from './castwhy';
import { skywayWord } from './skywayui';
import { mirrorWord } from './mirrorsui';
import { BOTH } from './mirrors';
import { OrbitFx, orbitWord } from './orbitfx';
import { roveWord, smoked } from './rove';
import { trekWord } from './trek';
import { asleep, vigilWord } from './vigil';
import { RoveFx } from './rovefx';
import { TrekFx } from './trekfx';
import { VigilFx } from './vigilfx';
import { errandWord } from './errand';
import { annalWord } from './annal';
import { rowWord } from './row';
import { surgeWord } from './surge';
import { RowFx } from './rowfx';
import { RahunFx } from './rahunfx';
import { AnnalFx } from './annalfx';
import { frontWord, tradeMark } from './front';
import { MosFx } from './mosfx';
import { duskWord } from './dusk';
import { hookMark, towWord } from './tow';
import { DuskFx } from './duskfx';
import { TaraeFx } from './taraefx';
import { huntWord } from './hunt';
import { LINE, RING, boundWord } from './bound';
import { BoundFx } from './boundfx';
import { HuntFx } from './huntfx';
import { gustWord } from './gust';
import { boltWord, rodsOf, SURGE } from './bolt';
import { PICK, bodyDist } from './pick';
import { writWord } from './writ';
import { WritFx } from './writfx';
import { GustFx } from './gustfx';
import { IrmaFx } from './irmafx';
import { TraitFx, traitWord } from './traitfx';
import { SignFx } from './signfx';
import { ErrandFx } from './errandfx';
import { musterWord } from './muster';
import { MusterFx } from './musterfx';
import { fateWord } from './fate';
import { FateFx } from './fatefx';
import { Keeper, crushReset, crushStep, ease, offscreen } from './brawl';
import { noteFrame } from './diarytext';
import { STEPS, Thrift, applyThrift } from './thrift';
import { relight } from './relight';
import { Beyond, COVERED, Cadence, FAR, lock, Rest, slit } from './cadence';
import { grainOf, tuneOf } from './sharp';
import { byProgram, dimFar, joinGrass } from './trim';
import { Letterer, type Lettering } from './lettering';
import { workNear } from './siege';
import { autoAim, BEASTS, bodyOf, canCast, forgeOf, inReach, preyOf, PROOF, cast, dist, guarded, heroOf, inSky, kindOf, ourRounds, RECALL, recall, seen, skillOpen, stunned, unitOf, type ArenaState, type HeroSt } from './rules';

/** 카논이 적은 증거와 다가오는 판결 */
const proofWord = (a: ArenaState, u: UnitState): string => { const p = a.info.get(u.uid)?.proof; return !p ? '' : p.due ? '판결' : a.b.time - p.at < PROOF.keep ? `증거 ${p.n}` : ''; };
/** 작은 글: 괴수와 포탑, 불려 나온 것들의 이름표 */
const FILM = [['rgba(10,17,32,0.85)', 3]] as const, LIGHTS = new Map<string, Lettering>();
/** 땅이 이보다 낮으면 허공이다. 고리와 겨눔 자리는 절벽을 따라 꺼지지 않고 바닥 높이로 잇는다 */
const PIT = -1.5;
const small = (weight: number, px: number, fill: string): Lettering => { const k = `${weight}${px}${fill}`; let L = LIGHTS.get(k); if (!L) LIGHTS.set(k, L = { weight, px, fill, rings: FILM }); return L; };
const WILD = '#e6c15a', BLUE = '#58b7ff', RED = '#ff6a4d', MINE = '#7be08a', /** 내 체력이 적을 때 */ WEAK = '#ffa53a';
/** 절약 화질에서 쓰는 값. pr: 화면 점 하나에 그리는 점의 수(원작 '낮음'은 0.8 이라 영웅 얼굴·무기가 뭉개진다) · fine: 영웅 모형의 촘촘함 */
const SAVER = { pr: 1, fine: 0.5 };
type Gfx = ReturnType<typeof loadGfx>;
const fineOf = (gfx: Gfx): number => (gfx === 'high' ? 1 : gfx === 'saver' ? SAVER.fine : 0.65);
/** 고르기 화면에서 지금 고른 영웅의 몸을 미리 지어 둔다 */
export const prepare = (unitId: string): Promise<void> => { const g = loadGfx(); return ahead(unitId, fineOf(g), SLIM[g]); };
type Box = Rect;

/** exact: 마우스로 겨눈 자리 (가까워도 자동으로 노리지 않는다) */
export interface AimInput { slot: number; x: number; y: number; cancel: boolean; exact?: boolean; /** 손가락으로 한 번 끌었다: 손을 뗄 때까지 알아서 노리지 않는다 (dragaim.ts) */ free?: boolean }

/** 내 영웅보다 이만큼 앞(오른쪽)을 화면 가운데에 둔다. 휴대폰에서는 스킬 단추들이 오른쪽을 많이 덮어 더 앞을 본다 */ const LEAD = [50, 110];

export class ArenaView {
  cam: Camera = { x: 300, y: MAP_H / 2, zoom: 0.8 };
  vp: Viewport = { width: 1, height: 1, dpr: 1 };
  overlay: RenderOverlay = { selected: new Set(), dragBox: null, aim: null, markers: [] };
  private still = false;
  /** 멈춤. 어디서 멈추든 싸움 소리도 함께 잦아들고 돌아온다 */
  get paused(): boolean { return this.still; }
  set paused(on: boolean) { this.still = on; sfx.hush(on, document.hidden); this.wake(); }
  private ownHits = new OwnHits(); private alarm = new Alarm();
  private sight: Sight = savedSight();
  /** 휴대폰을 가로로 들었나. 크기가 바뀔 때 다시 본다 */ private phone = isPhone();
  private span: number = spanOf(this.sight, this.phone);
  setSight(s: Sight): void { this.sight = s; try { localStorage.setItem(SIGHT_KEY, s); } catch { /* 이번만 */ } }
  aim: AimInput | null = null;
  /** 조이스틱·글쇠 (길이 0~1) */
  stick: Vec2 = { x: 0, y: 0 };
  attackHeld = false;
  /** 마우스가 있는 화면 자리, 오른쪽 클릭으로 가는 곳, 오른쪽 클릭으로 고른 적 (컴퓨터 조작, pc.ts) */
  mouse: Vec2 | null = null; walkTo: Vec2 | null = null; prey: number | null = null; /** 스킬이 다시 준비된 때 (단추 번쩍임) */ readyAt = [-9, -9, -9, -9]; private cdWas = [0, 0, 0, 0]; get clock(): number { return this.real; } private ping = { x: 0, y: 0, at: -9 };
  /** 짧게 눌러도 한 번은 치게 */
  private attackUntil = 0;
  onLost: ((why?: unknown, /** 한 걸음을 셈하다 멈춰 판의 상태가 어긋났을 수 있다. 적어 두면 안 된다 */ torn?: boolean) => void) | null = null;
  private b3d: Battle3D | null = null;
  private raf = 0; private last = 0; private acc = 0; private real = 0; private fails = 0; private shook = 0; /** 그림 장치를 잃은 뒤 지난 시간 (-1 = 멀쩡하다) */ private dark = -1;
  private dim = (e: Event): void => { this.dark = e.type === 'webglcontextlost' ? 0 : -1; this.wake(); const b = this.b3d; if (this.dark < 0 && b) void relight(b, () => this.b3d === b && this.dark < 0).then((ok) => { if (ok) this.wake(); }); };
  /** 그리는 박자와 쉬는 때 (cadence.ts). loop: 화면 고리, asleep: 멈춘 그림을 남겨 두고 쉬는 중 */
  private readonly beat = new Cadence(); private readonly rest = new Rest(); private readonly beyond = new Beyond(); private loop: ((now: number) => void) | null = null; private asleep = false;
  /** 쉬고 있었으면 다시 그린다. 그림이 달라질 일이 있을 때마다 부른다 */
  wake = (): void => { this.rest.stir(); if (!this.asleep || !this.loop) return; this.asleep = false; this.beat.resume(); this.raf = requestAnimationFrame(this.loop); };
  /** 바뀔 것이 없나: 멈춰 있거나, 결과 화면이 전장을 다 덮었다 */
  private get idle(): boolean { return this.dark < 0 && (this.a.winner ? !this.a.gate && this.endedFor > COVERED : this.paused); }
  private prime(): void { this.keeper.step(this.b3d?.programs as unknown as Parameters<Keeper['step']>[0]); }
  /** 상점이 화면을 덮은 동안 그 왼쪽에 남는 틈(px)만 그린다. 0 이면 다 그린다 */
  private gap = 0;
  cover(left: number | null, lean = 0): void { this.gap = left === null ? 0 : slit(left, lean, this.vp.width); this.crop(); this.wake(); }
  private crop(): void {
    const q = this.b3d as unknown as { renderer: { setScissorTest(on: boolean): void; setScissor(x: number, y: number, w: number, h: number): void }; pipe: { target: { width: number; height: number; scissorTest: boolean; scissor: { set(x: number, y: number, w: number, h: number): void } } } } | null; if (!q) return;
    const t = q.pipe.target, on = this.gap > 0, { width: W, height: H } = this.vp; t.scissorTest = on; t.scissor.set(0, 0, on ? Math.ceil(t.width * this.gap / W) : t.width, t.height); q.renderer.setScissor(0, 0, on ? this.gap : W, H); q.renderer.setScissorTest(on);
  }
  private top: CanvasRenderingContext2D;
  private subs = new Set<() => void>();
  /** 쓰러져 있는 동안 궁극기가 다 찼다 */ private ultDue = false;
  /** 궁극기 컷신 (ultcut.ts) */
  readonly cuts = new UltCuts();
  /** 궁극기 발동 연출: 컷신과 따로 전장 위에 늘 나온다 (ultfx.ts) */ ufx: UltFx | null = null;
  /** 땅에 남는 자리의 입체 그림: 선로·어둠·꽃가루 (groundfx.ts) */ private gfx: GroundFx | null = null;
  /** 본진과 포탑 모형. uid 로 찾고, 무너진 뒤에도 잔해로 남는다 */
  private works: Array<{ uid: number; model: Citadel; max: number; cd?: number }> = [];
  /** 루엔의 식물 모형 (병력 번호 → 모형과 지난 체력) */
  private garden = new Map<number, { p: Plant; hp: number }>();
  /** 허물·구름·빼앗긴 병사의 그림 */
  private brood: BroodFx | null = null; private phase: PhaseFx | null = null; private basic: BasicFx | null = null; private links: LinksFx | null = null; private dread: DreadFx | null = null; private elements: ElementsFx | null = null; private outpost: OutpostFx | null = null; private hatch: HatchFx | null = null;
  private relic: RelicFx | null = null;
  private tide: TideFx | null = null; private rove: RoveFx | null = null; private trek: TrekFx | null = null; private vigil: VigilFx | null = null; private muster: MusterFx | null = null; private errand: ErrandFx | null = null; private fate: FateFx | null = null; private hunt: HuntFx | null = null; private bounds: BoundFx | null = null; private dusk: DuskFx | null = null; private tow: TaraeFx | null = null; private annal: AnnalFx | null = null; private front: MosFx | null = null; private row: RowFx | null = null; private surge: RahunFx | null = null; private gust: GustFx | null = null; private bolt: IrmaFx | null = null; private sign: SignFx | null = null;
  private orbit: OrbitFx | null = null; /** 병과의 힘 */ private traits: TraitFx | null = null; private writs: WritFx | null = null;
  private skyway: SkywayFx | null = null; private mirrors: MirrorsFx | null = null;
  /** 스킬 그림의 셰이더를 판이 끝날 때까지 붙들어 둔 것 (rehearse.ts) */ private pins: Pins | null = null;
  private grass: Cover[] = [];
  /** 난전 덜기 (brawl.ts) */ private keeper = new Keeper(); private readonly letters = new Letterer();
  private scene: Scenery | null = null;
  private troupe: Troupe | null = null;
  private standing = (uid: number): boolean => this.a.heroes.some((h) => h.uid === uid) || !!unitOf(this.a, uid);
  private props: Props | null = null;
  /** 전장의 안개 */ readonly fog = new FogOfWar();
  private hud = 0;
  private endAt = -1;
  /** 판이 끝날 때의 전장 연출 */ private fin: Finale | null = null;

  constructor(public a: ArenaState, private canvas: HTMLCanvasElement) {
    this.top = canvas.getContext('2d')!;
  }

  /** 이 판의 배우들을 모은다: 영웅 여섯과 병사, 괴수 */
  private async gather(gfx: Gfx, alive: () => boolean): Promise<Troupe | null> {
    const fine = fineOf(gfx), ids = this.a.heroes.map((h) => h.def.unitId); bespeak(ids, fine, SLIM[gfx]).catch(() => { /* 아래에서 다시 짓는다 */ });
    const [rig, troops] = await Promise.all([loadRig(), loadTroops(), reelsReady(), beastsReady(fine, SLIM[gfx]), toolReady()]); if (!alive()) return null;
    const t = new Troupe(rig, fine, SLIM[gfx], [new Troops(rig, troops), new Den(fine, (uid) => { const i = this.a.info.get(uid); return !i ? 1 : crawling(this.a, i) ? crawlAt(this.a.b.time - i.crawl!) : stirAt(this.a, i); }, (u) => (isRisen(this.a.info.get(u.uid)) ? u.side === 'player' ? 0x58b7ff : 0xff5a3c : 0xffd27a)), new Worms(), new Swarm(), new Pups(gfx === 'saver'), new Raised(gfx === 'saver')]);
    t.dressOf = (u, root) => { dress(this.a, u, root); haloOf(this.a, u, root); this.tide?.seat(this.a, u, root); this.basic?.seat(this.a, u, root); this.rove?.seat(this.a, u, root); this.hunt?.seat(this.a, u, root); this.bounds?.seat(this.a, u, root); this.dusk?.seat(this.a, u, root); this.tow?.seat(this.a, u, root); this.annal?.seat(this.a, u, root); this.front?.seat(this.a, u, root); this.row?.seat(this.a, u, root); this.surge?.seat(this.a, u, root); }; t.stunned = (u) => stunned(this.a, u); t.moodOf = (u) => { const h = heroOf(this.a, u); return !h ? { size: 1, heat: 1, sink: 0 } : { size: 1 + 0.022 * forgeOf(h), heat: 1 + 0.12 * forgeOf(h), sink: h.hideUntil > this.a.b.time ? 1 : 0, ...this.phaseMood(u, h) }; }; t.struckOf = (u) => { const s = this.a.info.get(u.uid)?.struck, e = s ? (this.a.b.time - s.at) / 0.3 : 1; return e < 1 ? s!.k * (1 - e) ** 1.6 : 0; }; t.frostOf = (u) => (frozen(this.a, u) ? 0.85 : this.a.b.time < u.slowUntil && u.slowFactor > 0 && u.slowFactor < 1 ? 0.36 : 0); t.homes = new HomeFx((k, x, y, z, s) => this.b3d?.puff(k, x, y, z, s)); t.homeOf = (u) => { const h = heroOf(this.a, u); return h?.recallAt ? RECALL - (h.recallAt - this.a.b.time) : -1; }; t.tintOf = (u) => (u.side === 'player' ? 0x58b7ff : 0xff5a3c);
    await t.ready(ids, alive); return t;
  }

  async start(alive: () => boolean): Promise<void> {
    const gfx = loadGfx();
    const { Battle3D } = await import('../render3d/battle3d');
    // 몸을 짓는 일(일꾼)과 전장을 세우는 일(화면)을 함께 한다. 뼈대를 못 읽으면 예전 모형으로 그린다
    const cast = this.gather(gfx, alive).catch((e): null => { console.warn('[아레나] 새 영웅 모형을 못 읽음', e); return null; });
    armMotions();
    const { FIELD_LEAN } = await import('../render3d/field/shared'); Object.assign(FIELD_LEAN, { split: true, rock: true });
    const b3 = await Battle3D.create(ARENA_MISSION, gfx === 'high' ? 'high' : gfx === 'saver' ? 'low' : 'normal', false, false); b3.thumbs = false; b3.flatDecal = true; b3.leanDecal(); joinGrass(b3); byProgram(b3); dimFar(b3); b3.calmSun = true; b3.shelve(); softenGenesis(b3); softenArrow(b3); Object.assign(FIELD_LEAN, { split: false, rock: false });
    const drop = () => { void cast.then((t) => t?.dispose()); }, breath = () => new Promise<void>((r) => setTimeout(r));
    if (!alive()) { b3.dispose(); drop(); return; }
    // 일꾼들이 몸을 짓는 동안 화면은 전장과 그림 묶음을 세운다 (몸을 다 받고 나서 세우면 그만큼 놀며 기다린다). 숨을 돌리다가 나갔으면 stop 이 이미 치웠다
    this.b3d = b3; ease(b3.world); crushReset(); applyThrift(0, b3);
    // 절약 화질: 그림자·번짐은 끈 채, 영웅이 뭉개지지 않을 만큼만 해상도 배율을 올린다 (이 판의 설정만 바꾼다)
    if (gfx === 'saver') { const q = b3 as unknown as { Q: { pr: number } }; q.Q = { ...q.Q, pr: SAVER.pr }; }
    this.ufx = new UltFx(b3, gfx === 'saver'); this.gfx = new GroundFx(b3, gfx === 'saver'); this.brood = new BroodFx(b3, this.a); this.phase = new PhaseFx(b3); this.basic = new BasicFx(b3, gfx === 'saver'); this.links = new LinksFx(b3); this.dread = new DreadFx(b3); this.elements = new ElementsFx(b3, gfx === 'saver'); this.outpost = new OutpostFx(b3, gfx === 'saver'); this.hatch = new HatchFx(b3, gfx === 'saver');
    // 원작 그림이 영웅의 포구 섬광과 무기 끝 불꽃을 무릎 높이에 그리므로, 실제 무기 끝을 알려 준다
    { const L = (b3 as unknown as { units: { muzzleOf: (u: UnitState, ...z: [unknown, unknown, Vector3]) => Vector3 } }).units, was = L.muzzleOf.bind(L); L.muzzleOf = (u, def, ground, out) => this.basic?.tipOf(u.uid, out) ?? was(u, def, ground, out); }
    this.relic = new RelicFx(b3, gfx === 'saver');
    this.tide = new TideFx(b3, gfx === 'saver'); this.rove = new RoveFx(b3, gfx === 'saver'); this.trek = new TrekFx(b3, gfx === 'saver'); this.vigil = new VigilFx(b3, gfx === 'saver'); this.muster = new MusterFx(b3, gfx === 'saver'); this.errand = new ErrandFx(b3, gfx === 'saver'); this.fate = new FateFx(b3, gfx === 'saver'); this.hunt = new HuntFx(b3, gfx === 'saver'); this.bounds = new BoundFx(b3, gfx === 'saver'); this.dusk = new DuskFx(b3, gfx === 'saver'); this.tow = new TaraeFx(b3, gfx === 'saver'); this.annal = new AnnalFx(b3, gfx === 'saver'); this.front = new MosFx(b3, gfx === 'saver'); this.row = new RowFx(b3, gfx === 'saver'); this.surge = new RahunFx(b3, gfx === 'saver'); this.gust = new GustFx(b3, gfx === 'saver'); this.bolt = new IrmaFx(b3, gfx === 'saver'); this.sign = new SignFx(b3, gfx === 'saver');
    this.orbit = new OrbitFx(b3, gfx === 'saver'); this.traits = new TraitFx(b3, gfx === 'saver'); this.writs = new WritFx(b3, gfx === 'saver');
    for (const u of [...this.a.b.units.filter((x) => kindOf(this.a, x) === 'tower'), this.a.cores.player, this.a.cores.enemy]) {
      const model = new Citadel(u.side, kindOf(this.a, u) === 'core' ? 'base' : 'tower', this.a.info.get(u.uid)?.tier === 2);
      this.works.push({ uid: u.uid, model, max: u.stats.maxHp }); b3.stand(model.root, u.pos.x, u.pos.y);
      await breath(); if (!alive()) { drop(); return; }
    }
    // 이어서 하는 판: 이미 무너진 포탑은 병력 목록에 없으므로 잔해로 세운다. 다친 건물도 지금 모습에서 시작한다
    if (this.a.b.time > 0) {
      for (const side of ['player', 'enemy'] as const) for (const t of TOWER_POS[side]) {
        if (this.a.b.units.some((u) => u.side === side && kindOf(this.a, u) === 'tower' && dist(u.pos, t) < 1)) continue;
        const model = new Citadel(side, 'tower', t.tier === 2); this.works.push({ uid: -1, model, max: 1 }); b3.stand(model.root, t.x, t.y); await breath(); if (!alive()) { drop(); return; }
      }
      for (const w of this.works) { const u = unitOf(this.a, w.uid) ?? [this.a.cores.player, this.a.cores.enemy].find((c) => c.uid === w.uid); w.cd = u?.cooldown; w.model.age(u ? baseStage(u.hp, w.max) : 4); }
    }
    b3.mood(1.16, 1.12, 1.25, 0.6); b3.capGlow(2.2, 0.36); b3.veil(this.fog.tex, MAP_W, MAP_H);
    this.props = new Props(b3); this.scene = new Scenery(b3); b3.stand(this.scene.root, 0, 0); this.scene.root.position.set(0, 0, 0);
    if (this.a.skyway) { this.skyway = new SkywayFx(b3); this.skyway.update(this.a, 0); }
    if (this.a.mirrors) { this.mirrors = new MirrorsFx(b3); this.mirrors.update(this.a, 0); }
    for (const g of BUSHES) { const m = coverFor(g, b3.unit, MAP.id); this.grass.push(m); b3.stand(m.root, g.x, g.y); }
    groundRingStyle.ally = BLUE;
    groundRingStyle.tint = (u) => (this.a.info.get(u.uid)?.kind === 'beast' ? WILD : null);
    Object.assign(b3.canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', pointerEvents: 'none' });
    this.canvas.parentElement!.insertBefore(b3.canvas, this.canvas);
    this.resize();
    this.follow(1);
    void b3.ready(b3.world).catch(() => { /* 예열 때 다시 한다 */ }); // 몸을 기다리는 동안 전장의 셰이더부터 준비시킨다
    const troupe = await cast; if (!alive()) { troupe?.dispose(); return; } dimField(b3);
    if (!troupe) { await Battle3D.loadOld(); if (!alive()) return; } // 예전 모형으로 그릴 때만 받는다
    this.troupe = troupe; if (troupe && this.basic) this.basic.troopTip = (id, out) => troupe.tipOf(id, out); armMotions(this.troupe?.hooks); closeShop();
    this.troupe?.enter(b3.world, this.a.heroes.map((h) => bodyOf(this.a, h)).filter((u): u is UnitState => !!u));
    // 처음 나오는 병사·망령을 미리 그려 두어 첫 공세 때 멈칫하지 않게 한다
    const warm = structuredClone(this.a.b); warm.loadout = { ...warm.loadout, mainCommanderId: '', deputyId: '' }; // 원작의 사령관 병력은 아레나에 나오지 않으므로 굽지 않는다
    for (const [id, side, ctl] of [
      ['lgn_bulwarkGuard', 'player', 'allyAI'], ['v07_shockRifleman', 'player', 'allyAI'], ['icl_siegeWalker', 'player', 'allyAI'], ['cha_wraith', 'player', 'allyAI'],
      ['ug_shield', 'enemy', 'enemyAI'], ['ug_guard', 'enemy', 'enemyAI'], ['ug_lancer', 'enemy', 'enemyAI'], ['cha_wraith', 'enemy', 'enemyAI'],
      ['en_carapace', 'enemy', 'enemyAI'], ['en_spitter', 'enemy', 'enemyAI'], ['cd_maw', 'enemy', 'enemyAI'], ['cd_maw', 'player', 'allyAI'],
    ] as const) spawnUnit(warm, id, side, ctl, { x: 600, y: 500 });
    // 로코의 기관차와 베스파의 유충은 그 영웅이 나온 판에서만 미리 그린다
    for (const h of this.a.heroes) for (const id of h.def.key === 'loco' ? ['lc_runaway'] : h.def.key === 'vespa' ? ['ves_larva'] : h.def.key === 'odra' ? ['odr_worm'] : h.def.key === 'selin' ? ['sel_brood'] : h.def.key === 'arche' ? ['arh_brood', 'arh_matron'] : h.def.key === 'echo' ? ['ech_ghost'] : h.def.key === 'grit' ? ['grt_titan'] : []) spawnUnit(warm, id, h.side, h.side === 'player' ? 'allyAI' : 'enemyAI', { x: 600, y: 500 });
    try { await b3.prewarm(warm, this.cam, this.vp, this.overlay, THEME); } catch (e) { if (alive()) console.warn('[아레나] 예열 실패', e); }
    b3.settle(); if (alive()) await b3.loosen().catch(() => { /* 첫 장면에서 준비된다 */ });
    if (!alive()) return;
    const lite = gfx === 'saver';
    const pins = await rehearse(b3, this.a, (st) => { // 이 판에서 쓰는 것과 같은 묶음을 새로 만들어 가짜 무대에 세운다
      const late = <T extends { update(a: ArenaState, real: number): void; dispose(): void }>(x: T): Act => ({ show: (a, real) => x.update(a, real), dispose: () => x.dispose() }), u = new UltFx(st, lite), g = new GroundFx(st, lite);
      return [{ show: (a, _r, dt) => { u.take(a, dt, false); u.draw(a); }, dispose: () => u.dispose() }, { show: (a, real) => g.draw(a, real), dispose: () => g.dispose() },
        late(new PhaseFx(st)), late(new LinksFx(st)), late(new DreadFx(st)), late(new ElementsFx(st, lite)), late(new OutpostFx(st, lite)), late(new HatchFx(st, lite)), late(new RelicFx(st, lite)), late(new TideFx(st, lite)), late(new RoveFx(st, lite)), late(new TrekFx(st, lite)), late(new VigilFx(st, lite)), late(new MusterFx(st, lite)), late(new ErrandFx(st, lite)), late(new FateFx(st, lite)), late(new HuntFx(st, lite)), late(new BoundFx(st, lite)), late(new DuskFx(st, lite)), late(new TaraeFx(st, lite)), late(new AnnalFx(st, lite)), late(new RowFx(st, lite)), late(new RahunFx(st, lite)), late(new GustFx(st, lite)), late(new IrmaFx(st, lite)), late(new SignFx(st, lite)), late(new OrbitFx(st, lite)), late(new TraitFx(st, lite)), late(new WritFx(st, lite))];
    }, alive);
    if (!alive()) { pins.release(); return; }
    this.pins = pins;
    this.last = performance.now();
    // 태블릿이 그림 장치를 거두어 가면 전장이 새까매진다. 그동안 판을 멈추고 기다리다가, 5초가 지나도 돌아오지 않으면 알린다
    // 판이 끝나면 꼭 뗀다: 공용 재질이 지난 판의 화면을 쥐고 있어, 안 떼면 판마다 수십 MB 가 쌓인다
    b3.canvas.addEventListener('webglcontextlost', this.dim); b3.canvas.addEventListener('webglcontextrestored', this.dim);
    document.addEventListener('visibilitychange', this.wake); // 다른 앱에 다녀오면 남겨 둔 장이 지워져 있을 수 있다
    const frame = this.loop = (now: number) => {
      this.raf = requestAnimationFrame(frame);
      if (this.dark >= 0) { this.dark += Math.min(0.1, (now - this.last) / 1000); this.last = now; if (this.dark > 5) { cancelAnimationFrame(this.raf); this.onLost?.(); } return; }
      const gone = this.beat.step(now); if (!gone) return;
      if (this.rest.settled && this.idle) { // 마지막 장을 남겨 두고, 싸움 중에 멈칫하지 않게 셰이더 준비만 마저 한 뒤 고리를 멈춘다
        this.last = now; this.prime(); if (this.rest.pass(this.keeper.left > 0)) { cancelAnimationFrame(this.raf); this.asleep = true; } return;
      }
      const dt = Math.min(0.1, gone / 1000);
      this.last = now;
      this.spend(dt, this.took); const t0 = performance.now(); this.turn(dt); this.took = performance.now() - t0; // 선명도를 바꾸면 그림판이 지워지므로, 꼭 그리기 전에 바꾼다
      this.rest.drew(this.idle);
    };
    this.raf = requestAnimationFrame(frame);
  }

  stop(): void {
    endLong(); sfx.hush(false); // 멈춘 채로 떠나도 다음 화면의 소리는 온전하게
    recallOrders(); armMotions(); // 동작 고리가 끝난 판을 통째로 붙들지 않게
    this.pins?.release(); this.pins = null; this.loop = null; document.removeEventListener('visibilitychange', this.wake);
    this.b3d?.canvas.removeEventListener('webglcontextlost', this.dim); this.b3d?.canvas.removeEventListener('webglcontextrestored', this.dim);
    this.orbit?.dispose(); this.orbit = null; this.traits?.dispose(); this.traits = null; this.writs?.dispose(); this.writs = null;
    this.skyway?.dispose(); this.skyway = null; this.mirrors?.dispose(); this.mirrors = null;
    cancelAnimationFrame(this.raf); this.fin?.dispose(); this.fin = null; this.ufx?.dispose(); this.ufx = null; this.gfx?.dispose(); this.gfx = null; this.rove?.dispose(); this.rove = null; this.trek?.dispose(); this.trek = null; this.vigil?.dispose(); this.vigil = null; this.muster?.dispose(); this.muster = null; this.errand?.dispose(); this.errand = null; this.fate?.dispose(); this.fate = null; this.hunt?.dispose(); this.hunt = null; this.bounds?.dispose(); this.bounds = null; this.dusk?.dispose(); this.dusk = null; this.tow?.dispose(); this.tow = null; this.annal?.dispose(); this.annal = null; this.front?.dispose(); this.front = null; this.row?.dispose(); this.row = null; this.surge?.dispose(); this.surge = null; this.gust?.dispose(); this.gust = null; this.bolt?.dispose(); this.bolt = null; this.sign?.dispose(); this.sign = null; this.phase?.dispose(); this.basic?.dispose(); this.basic = null; this.phase = null; this.links?.dispose(); this.links = null; this.dread?.dispose(); this.dread = null; this.elements?.dispose(); this.elements = null; this.outpost?.dispose(); this.outpost = null; this.hatch?.dispose(); this.hatch = null; this.relic?.dispose(); this.relic = null; this.tide?.dispose(); this.tide = null; this.troupe?.dispose(); this.fog.dispose(); for (const w of this.works) w.model.dispose(); for (const g of this.garden.values()) g.p.dispose(); this.garden.clear(); disposeGarden(); this.brood?.dispose(); this.brood = null; for (const g of this.grass) g.dispose(); this.scene?.dispose(); this.props?.dispose(); groundRingStyle.tint = null; this.b3d?.dispose(); this.b3d?.canvas.remove(); this.b3d = null; }
  /** 요즘 초당 장면 수 (잰 것이 없으면 0) */
  get fps(): number { return this.paused ? 0 : this.b3d?.status.fps ?? 0; }
  subscribe(fn: () => void): () => void { this.subs.add(fn); return () => this.subs.delete(fn); }

  /** 느린 기기의 단계적 절약 (thrift.ts) */
  private thrift = new Thrift();
  private took = 0;
  private spend(dt: number, ms: number): void {
    const s = this.b3d?.status; if (!s || !ms || this.paused || this.a.winner) return;
    const held = lock.step(dt * 1000, s.stuck && s.scale > s.floor + 1e-6); this.b3d!.capped = held;
    if (this.thrift.step(dt, s.fps, s.stuck && !(held && this.thrift.futile))) { applyThrift(this.thrift.level, this.b3d); this.resize(); }
    noteFrame(ms, s.scale, this.thrift.level);
  }
  resize(): void {
    const r = this.canvas.getBoundingClientRect();
    if (r.width < 2) return;
    this.phone = isPhone();
    const dpr = Math.min(loadGfx() === 'saver' ? 1.5 : 2, window.devicePixelRatio || 1);
    this.vp = { width: r.width, height: r.height, dpr: Math.min(dpr, STEPS[this.thrift.level].dpr) };
    this.canvas.width = Math.round(r.width * this.vp.dpr); this.canvas.height = Math.round(r.height * this.vp.dpr);
    this.b3d?.fine(grainOf(r.width, r.height), tuneOf(r.width, r.height)); this.b3d?.resize(r.width, r.height, dpr); this.gap = 0; this.crop(); this.wake();
  }

  /** 쓰러져 있는 동안 마우스로 끌어 옮긴 만큼 (싸움터 길이) */
  private slide = { x: 0, y: 0 };
  pull(dx: number, dy: number): void { const z = this.cam.zoom * this.mag; this.slide.x -= dx / z; this.slide.y -= dy / z / 0.75; }
  /** 작은 지도를 누르고 있으면 보는 자리 */
  glance: Vec2 | null = null;
  private get mag(): number { return this.b3d?.viewMag ?? 1; }
  private follow(k: number, dt = 0): void {
    const me = bodyOf(this.a, this.a.heroes[0]);
    let to = me?.pos ?? { x: this.cam.x, y: this.cam.y };
    // 쓰러져 기다리는 동안에는 조이스틱으로 전장을 둘러본다
    if (!me && dt) to = { x: this.cam.x + this.stick.x * 950 * dt / k, y: this.cam.y + this.stick.y * 950 * dt / k };
    if (!me && (this.slide.x || this.slide.y)) { to = { x: this.cam.x + this.slide.x / k, y: this.cam.y + this.slide.y / k }; } this.slide = { x: 0, y: 0 };
    if (this.glance) to = this.glance;
    // 끝난 뒤에는 무너진 핵을 비춘다
    if (this.a.winner && !this.a.gate) to = this.a.cores[this.a.winner === 'player' ? 'enemy' : 'player'].pos;
    this.span += (spanOf(this.sight, this.phone) - this.span) * k;
    const zoom = Math.max(this.vp.width / this.span, this.vp.height / (this.span * 0.81)) / this.mag * (1 + CUT.zoom * this.cuts.pull(this.real));
    this.cam = clampCamera({ x: this.cam.x + (to.x + (me && !this.glance && !this.a.winner ? LEAD[+this.phone] : 0) - this.cam.x) * k, y: this.cam.y + (to.y - this.cam.y) * k, zoom }, MAP_W, MAP_H, this.vp, this.b3d?.maxZoom ?? 2.4, this.mag);
  }

  /** 포탑부터 치기 (siege.ts). work: 지금 칠 수 있는 건물, siege: 그 건물을 치는 중 */ work: UnitState | null = null; siege = false;
  pressSiege(): void { this.siege = !this.siege && !!this.work; if (this.siege) { this.walkTo = null; this.prey = null; } }
  goHome(): boolean { this.walkTo = null; this.prey = null; this.siege = false; const a = this.a, h = a.heroes[0], no = homeBlock(a, h); if (no) { tellMe(a, no); return false; } return recall(a, h); }
  pressAttack(on: boolean): void { this.attackHeld = on; if (on) this.siege = false; if (on) this.attackUntil = this.a.b.time + 0.35; if (on && !this.stick.x && !this.stick.y && !this.walkTo && this.prey === null && strikeVoid(this.a, this.a.heroes[0])) tellMe(this.a, '가까이에 적이 없습니다'); }

  /** 짧게 누르면 알아서 적을 노린다 */
  quickCast(i: number): boolean {
    return this.fire({ slot: i, x: 0, y: 0, cancel: false });
  }
  /** 대기 시간이 거의 다 찼을 때 누른 스킬. 다 차는 순간 나간다 */
  private later: { m: AimInput; until: number } | null = null;
  /** 스킬을 내보낸다. 못 쓰거나 닿는 적이 없으면 까닭을 내 영웅 위에 띄운다 */
  private fire(m: AimInput): boolean {
    const a = this.a, h = a.heroes[0], i = m.slot, u = bodyOf(a, h); this.later = null;
    if (!u || !skillOpen(h, i)) return false;
    if (h.cds[i] > 0) { if (h.cds[i] <= SOON) this.later = { m, until: a.b.time + h.cds[i] + 0.1 }; return false; }
    if (this.tell(i)) return false;
    if (!this.loose(m)) { const r = skillNow(a, h, i).range; return cast(a, h, i, { x: u.pos.x + m.x * r, y: u.pos.y + m.y * r }); }
    if (castVoid(a, h, i) && !this.sure(i)) { tellMe(a, '닿는 적이 없습니다 (한 번 더 누르면 씁니다)'); return false; }
    return cast(a, h, i, autoAim(a, h, i, this.prey));
  }
  /** 닿는 적이 없는데 톡 누른 스킬: 처음에는 아끼고, SURE 초 안에 같은 단추를 다시 누르면 내보낸다 (끌어 겨눈 것은 바로 나간다) */
  private twice: { i: number; at: number } | null = null;
  private sure(i: number): boolean { const t = this.a.b.time, w = this.twice, ok = sureCast(w, i, t); this.twice = ok ? null : { i, at: t }; return ok; }
  /** 몸이 묶여 있어 못 쓰면 까닭을 띄우고 true */
  tell(i: number): boolean { const no = castBlock(this.a, this.a.heroes[0], i); const now = this.a.b.time, u = bodyOf(this.a, this.a.heroes[0]), p = u && plightOf(this.a, u); if (no && p && MUTE.has(p.word) && p.until - now > BRIEF.hard) this.asked = now; else tellMe(this.a, no); return !!no; }
  /** 묶여 있는 동안 스킬을 누른 때. 상태 칸에 까닭을 한 줄 더 적는다 */ private asked = -9;
  private catchUp(): void { const l = this.later; if (!l) return; if (this.a.b.time > l.until) this.later = null; else if (this.a.heroes[0].cds[l.m.slot] <= 0) this.fire(l.m); }
  /** 끌지 않고 눌렀으면 자동 조준한다 */
  private loose(m: AimInput): boolean { return !m.exact && !m.free; }
  /** 화면 자리 → 싸움터 자리. 그리기 셈을 거꾸로 좁혀 간다 */
  worldAt(s: Vec2): Vec2 | null {
    const p = { x: this.cam.x, y: this.cam.y }, e = 20;
    for (let i = 0; i < 10; i++) {
      const c = this.at(p), x = this.at({ x: p.x + e, y: p.y }), y = this.at({ x: p.x, y: p.y + e }); if (!c || !x || !y) return null;
      const a = (x.x - c.x) / e, b = (y.x - c.x) / e, d = (x.y - c.y) / e, f = (y.y - c.y) / e, det = a * f - b * d, dx = s.x - c.x, dy = s.y - c.y; if (Math.abs(det) < 1e-9) return null;
      const lim = (v: number) => Math.max(-600, Math.min(600, v)); p.x += lim((dx * f - b * dy) / det); p.y += lim((a * dy - d * dx) / det);
      if (Math.abs(dx) + Math.abs(dy) < 0.5) break;
    }
    return { x: Math.max(0, Math.min(MAP_W, p.x)), y: Math.max(0, Math.min(MAP_H, p.y)) };
  }
  /** 마우스 밑의 적 */
  private under(): UnitState | null {
    if (!this.mouse) return null;
    let best: UnitState | null = null, near = 1;
    for (const u of preyOf(this.a, 'player')) {
      if (guarded(this.a, u) || !seen(this.a, 'player', u)) continue;
      const f = this.at(u.pos), m = this.b3d!.anchorOf(u), e = this.at({ x: u.pos.x + u.radius, y: u.pos.y }); if (!f || !e) continue;
      const n = this.a.info.get(u.uid)?.nest, [w, up] = n ? (n.giant ? PICK.giant : PICK.nest) : [heroOf(this.a, u) ? PICK.hero : PICK.rest, 0], head = { x: m.x * 2 - f.x, y: m.y * 2 - f.y - up };
      const d = bodyDist(this.mouse, f, head, Math.max(w, Math.abs(e.x - f.x) * PICK.wide)); if (d < near) { near = d; best = u; }
    }
    return best;
  }
  /** 오른쪽 클릭: 적이면 다가가 치고, 땅이면 그리로 걷는다. drag: 누른 채 끄는 중 */
  order(drag = false): void {
    if (!bodyOf(this.a, this.a.heroes[0]) || !this.mouse) return; this.siege = false;
    if (drag && this.prey !== null) return;
    const t = drag ? null : this.under(); this.prey = t?.uid ?? null; this.walkTo = t ? null : this.worldAt(this.mouse);
    if (this.walkTo && !drag) this.ping = { ...this.walkTo, at: this.real };
  }
  /** 「여기로」 신호의 자리를 고르는 중 */
  pointing = false;
  /** 「여기로」: 마우스가 땅을 가리키고 있으면 바로 보내고, 아니면 자리를 고르게 한다 */
  point(): void {
    const a = this.a; if (a.winner || (a.order && a.b.time - a.order.at < SIGNAL_CD) || (a.drill && !a.drill.mates)) return;
    const p = this.mouse && this.worldAt(this.mouse); if (p) signal(a, 'here', p); else this.pointing = true;
  }
  /** 왼쪽 클릭: 가리킨 적이 있으면 그 적을 친다 */
  strikeAt(): void { this.walkTo = null; this.prey = this.under()?.uid ?? null; }
  /** 글쇠로 스킬 겨누기 시작 */
  aimAt(slot: number): boolean {
    const h = this.a.heroes[0]; if (!canCast(this.a, h, slot)) return false;
    this.aim = { slot, x: 0, y: 0, cancel: false, exact: true }; this.track(); return true;
  }
  private track(): void {
    const m = this.aim, u = bodyOf(this.a, this.a.heroes[0]); if (!m?.exact || !u || !this.mouse) return;
    const p = this.worldAt(this.mouse); if (!p) return;
    const r = Math.max(1, skillNow(this.a, this.a.heroes[0], m.slot).range), dx = (p.x - u.pos.x) / r, dy = (p.y - u.pos.y) / r, l = Math.max(1, Math.hypot(dx, dy)); m.x = dx / l; m.y = dy / l;
  }
  /** 컴퓨터 조작을 조이스틱 값으로 바꾼다 */
  private readonly skirter = new Skirter();
  private steer(): { move: Vec2; attack: boolean } {
    const a = this.a, me = a.heroes[0], u = bodyOf(a, me), attack = this.attackHeld || a.b.time < this.attackUntil, move = { ...this.stick };
    me.focus = null; this.work = workNear(a, me, this.work?.uid ?? null); if (!this.work) this.siege = false;
    if (!u) { this.walkTo = null; this.prey = null; return { move, attack }; }
    if (this.siege && this.work) {
      const t = this.work; if (inReach(u, t)) { me.focus = t.uid; return { move, attack: true }; }
      if (move.x || move.y) return { move, attack: false };
      const d = dist(t.pos, u.pos) || 1; return { move: { x: (t.pos.x - u.pos.x) / d, y: (t.pos.y - u.pos.y) / d }, attack: false }; // 사거리 끝에서 살짝 밀려났으면 다시 다가선다
    }
    if (move.x || move.y) { this.walkTo = null; if (!attack) this.prey = null; }
    if (this.prey !== null) {
      const t = unitOf(a, this.prey); if (!t || guarded(a, t) || !seen(a, 'player', t)) { this.prey = null; return { move, attack }; }
      if (inReach(u, t)) { me.focus = t.uid; return { move, attack: true }; }
      if (move.x || move.y) return { move, attack };
      if (sieged(a, me) || rooted(a, u)) return { move, attack: true }; // 걸을 수 없는 동안에는 닿는 적이라도 친다
      const d = dist(t.pos, u.pos) || 1; return { move: { x: (t.pos.x - u.pos.x) / d, y: (t.pos.y - u.pos.y) / d }, attack: false };
    }
    if (this.walkTo) { const d = dist(this.walkTo, u.pos); if (d < 10) this.walkTo = null; else return { move: { x: (this.walkTo.x - u.pos.x) / d, y: (this.walkTo.y - u.pos.y) / d }, attack }; }
    return { move, attack };
  }

  /** 끌어서 놓으면 조준한 곳으로 */
  aimPoint(): Vec2 | null {
    const u = bodyOf(this.a, this.a.heroes[0]);
    if (!u || !this.aim) return null;
    const r = skillNow(this.a, this.a.heroes[0], this.aim.slot).range;
    if (this.loose(this.aim)) { // 아직 안 끌었으면 자동으로 노릴 자리를 미리 보여 준다
      const p = autoAim(this.a, this.a.heroes[0], this.aim.slot, this.prey), l = dist(p, u.pos), k = Math.min(1, r / Math.max(1, l));
      return { x: u.pos.x + (p.x - u.pos.x) * k, y: u.pos.y + (p.y - u.pos.y) * k };
    }
    return { x: u.pos.x + this.aim.x * r, y: u.pos.y + this.aim.y * r };
  }

  /** 규칙은 1초에 30번만 셈하므로, 바로 앞 자리를 적어 두고 그 사이를 이어 그린다. 그냥 그리면 걸을 때 두두둑 끊긴다 */
  private was = new Map<object, { x: number; y: number; f: number }>();
  private keep(): void {
    const b = this.a.b; this.was.clear();
    for (const u of b.units) this.was.set(u, { x: u.pos.x, y: u.pos.y, f: u.facing });
    for (const p of b.projectiles) this.was.set(p, { x: p.pos.x, y: p.pos.y, f: 0 });
    for (const e of b.effects) this.was.set(e, { x: e.pos.x, y: e.pos.y, f: 0 });
  }
  /** 이어 그릴 자리로 잠깐 옮긴다. 돌려준 함수를 부르면 되돌린다 (규칙이 보는 값은 바뀌지 않는다) */
  private glide(): () => void {
    const b = this.a.b, k = Math.min(1, this.acc / STEP), back: Array<() => void> = [], time = b.time;
    const slip = (o: { pos: Vec2 }) => {
      const w = this.was.get(o), p = o.pos; if (!w) return;
      const dx = p.x - w.x, dy = p.y - w.y;
      if ((!dx && !dy) || dx * dx + dy * dy > 60 * 60) return; // 건너뛴 자리는 잇지 않는다
      o.pos = { x: w.x + dx * k, y: w.y + dy * k }; back.push(() => { o.pos = p; });
    };
    for (const u of b.units) {
      slip(u);
      const w = this.was.get(u), f = u.facing; if (!w || w.f === f) continue;
      u.facing = w.f + Math.atan2(Math.sin(f - w.f), Math.cos(f - w.f)) * k; back.push(() => { u.facing = f; });
    }
    b.projectiles.forEach(slip); b.effects.forEach(slip);
    b.time += Math.min(this.acc, STEP); back.push(() => { b.time = time; });
    return () => { for (const r of back) r(); };
  }

  /** 규칙을 셈하다 난 오류도 붙잡는다. 놓치면 화면이 아무 말 없이 굳은 채로 남는다 */
  private turn(dt: number): void {
    try { this.tick(dt); } catch (e) {
      if (++this.fails === 1) console.error('[아레나] 판 셈 실패', e);
      if (this.fails > 30) { cancelAnimationFrame(this.raf); this.onLost?.(e, true); }
    }
  }

  private tick(dt: number): void {
    const a = this.a, b = a.b, me = a.heroes[0];
    this.real += dt;
    if (!this.paused) {
      if (!me.ai) { const s = this.steer(), at = bodyOf(a, me); me.move = at ? sidle(at.pos, this.skirter.turn(navOf(ARENA_MISSION), at.pos, s.move, MAP_W, MAP_H), ourRounds(a, at)) : s.move; me.attack = s.attack; } this.track();
      this.acc += dt * (a.winner ? paceOf(this.endedFor) : Math.min(this.cuts.pace(this.real), this.ufx?.pace() ?? 1)); // 본진이 무너지면 잠깐 멈췄다가 느리게, 내 궁극기 컷신 동안에도 느리게
      let n = 0;
      while (this.acc >= STEP && n < 4) { this.keep(); stepArena(a); this.catchUp(); this.acc -= STEP; n++; }
      if (n === 4) this.acc = 0;
      // 궁극기 컷신: 새 띠는 곧바로 화면에 알리고, 큰 컷신이면 내 궁극기 소리를 느려진 만큼 늦춘다
      if (this.cuts.take(a, this.real)) {
        if (this.cuts.slowAt === this.real) { for (const c of a.cues) if (c.mine && c.id === `s:${me.def.skills[3].id}`) c.wait = CUT_LAG; cue(a, 'cutIn', undefined, true); }
        else { const c = this.cuts.side[this.cuts.side.length - 1]; if (c?.at === this.real) cue(a, c.kind === 'them' ? 'cutFoe' : 'cutMate', undefined, true); }
        for (const f of this.subs) f();
      }
      if (this.ufx?.take(a, dt, this.cuts.slowAt === this.real)) for (const f of this.subs) f(); // 궁극기 발동 연출 (큰 컷신이 뜨면 멈칫은 뺀다)
      if (a.winner && this.endAt < 0) {
        this.endAt = this.real; sfx.stopMusic(); sfx.jingle(a.winner === 'player'); if (!a.gate) cue(a, 'coreFall', undefined, true); // 관문은 본진이 무너지지 않고 끝난다
        if (this.b3d && !a.gate) this.fin = new Finale(this.b3d, a.winner === 'player', a.cores[a.winner === 'player' ? 'enemy' : 'player'].pos, loadGfx() === 'saver', () => a.heroes.filter((h) => h.side === 'player').map((h) => bodyOf(a, h)?.pos).filter((p): p is Vec2 => !!p));
      }
      this.fin?.update(this.endedFor, dt);
      const back = this.glide(); const swap = a.fronts.some((p) => p.kind === 'trade' && (p.uid === me.uid || p.hero === me.id) && b.time - p.born < 0.7); /* 모스와 자리가 바뀌면 카메라가 훅 튀지 않게 조금 느리게 따라간다 */ this.follow(1 - Math.exp(-dt * (swap ? 4.5 : 7)), dt); back();
    }
    const ear = { x: this.cam.x, y: this.cam.y, halfWidth: this.vp.width / 2 / (this.cam.zoom * this.mag), dim: DIM }, heard = this.ownHits.take(b.effects, b.sounds);
    if (b.sounds.length) { b.sounds = []; sfx.playEvents(heard, ear); }
    tendLong((i) => !bodyOf(a, a.heroes[i]));
    const mine = bodyOf(a, me);
    if (!this.paused && mine && !a.winner && mine.hp < mine.stats.maxHp * 0.25 && b.time - me.lastHurt < 5) cue(a, 'lowHp', undefined, true);
    // 다시 쓸 수 있게 된 스킬, 멀리서 공격받는 우리 건물을 소리로 알린다
    me.cds.forEach((c, i) => { if (this.cdWas[i] > 0 && c <= 0 && mine) { this.readyAt[i] = this.real; cue(a, 'artReady', undefined, true); if (i === 3) tellMe(a, '궁극기를 다시 쓸 수 있습니다'); } else if (i === 3 && this.cdWas[i] > 0 && c <= 0) this.ultDue = true; this.cdWas[i] = c; });
    if (this.ultDue && mine) { this.ultDue = false; if (me.cds[3] <= 0) { this.readyAt[3] = this.real; cue(a, 'artReady', undefined, true); tellMe(a, '궁극기를 다시 쓸 수 있습니다'); } } // 쓰러져 있는 동안 다 찼으면 다시 나온 뒤에 알린다
    if (!me.ai) tellMe(a, this.homing.step(a));
    if (!this.paused && !me.ai) { this.purse.step(a); if (coachOn()) this.gang.step(a); }
    if (!this.paused && [...b.units, a.cores.player].some((u) => u.side === 'player' && u.hp > 0 && u.hurtAt !== undefined && b.time - u.hurtAt < 0.2 && (kindOf(a, u) === 'tower' || kindOf(a, u) === 'core') && (!mine || dist(u.pos, mine.pos) > 800))) cue(a, 'siege', undefined, true);
    if (!this.paused && !me.ai && !a.winner && this.alarm.step(a)) cue(a, 'danger', undefined, true);
    if (a.cues.length) { const c = a.cues; a.cues = []; playCues(c, ear, this.real); }
    // 어느 편이든 안쪽 포탑이 무너지면 음악을 조금 당긴다
    sfx.setTempo(towersLeft(a, 'player') === 0 || towersLeft(a, 'enemy') === 0 ? 1.08 : 1);
    // 여럿이 한꺼번에 터뜨리는 판이라 원작보다 화면 흔들림을 줄인다
    this.shook = b.shake; b.shake = b.shake * 0.35 + (this.fin ? shakeOf(this.endedFor) : 0) + (this.ufx?.quake ?? 0);
    if (!this.paused) this.moveWorks(dt);
    if (this.b3d) { const { width: W, height: H } = this.vp, z = this.cam.zoom * this.mag / this.b3d.unit; this.b3d.puffShare = crushStep(W * H / (z * z), dt, this.b3d.puffArea); this.prime(); }
    this.fog.update(a, dt);
    if (this.endAt >= 0) this.canvas.style.opacity = String(Math.max(0, 1 - this.endedFor / 0.5)); // 판이 끝나면 이름표와 숫자를 걷어, 무너지는 본진과 승패 글자만 남긴다
    const back = this.glide();
    try {
      // 포탑은 따로 세운 모형이 대신하므로 병력 그림에서는 뺀다. 우리 편이 못 보는 적도 그리지 않는다
      this.ufx?.draw(a); this.gfx?.draw(a, this.real); this.links?.update(a, this.real); this.dread?.update(a, this.real); this.elements?.update(a, this.real); this.outpost?.update(a, this.real); this.hatch?.update(a, this.real);
      this.relic?.update(a, this.real);
      this.tide?.update(a, this.real); this.rove?.update(a, this.real); this.trek?.update(a, this.real); this.vigil?.update(a, this.real); this.muster?.update(a, this.real); this.errand?.update(a, this.real); this.fate?.update(a, this.real); this.hunt?.update(a, this.real); this.bounds?.update(a, this.real); this.dusk?.update(a, this.real); this.tow?.update(a, this.real); this.annal?.update(a, this.real); this.front?.update(a, this.real); this.row?.update(a, this.real); this.surge?.update(a, this.real); this.gust?.update(a, this.real); this.bolt?.update(a, this.real); this.sign?.update(a, this.real);
      this.orbit?.update(a, this.real); this.traits?.update(a, this.real); this.writs?.update(a, this.real); this.basic?.update(a, this.real);
      this.skyway?.update(a, this.real); this.mirrors?.update(a, this.real);
      const all = b.units, hid = this.b3d?.hidden, eye = this.b3d?.lens(), m = this.b3d?.unit ?? 1; hid?.clear(); this.beyond.tidy(all);
      b.units = all.filter((u) => { const k = kindOf(a, u); if (k === 'tower' || k === 'plant' || k === 'husk') return false; // 식물과 허물도 따로 세운 모형이 대신한다
        if (k !== 'hero' && a.info.get(u.uid)?.sent) return false; // 저편으로 간 병사와 괴수. 영웅은 몸이 흩어지는 것으로 보인다
        if (seen(a, 'player', u) && !this.beyond.skip(u.uid, !!eye && u !== mine && offscreen(eye, u.pos.x * m, 3, u.pos.y * m, FAR))) return true; hid?.add(u.uid); return false; }); // 화면에서 아주 먼 우리 편은 안개 속의 적과 똑같이 다룬다
      const shots = b.projectiles; if (this.outpost && shots.length) b.projectiles = shots.filter((p) => !this.outpost!.takes(p) && !this.hatch?.takes(p)); // 베일의 유리 세모는 outpostfx, 볼코바의 탄줄기는 hatchfx 가 그린다
      if (this.orbit && shots.length) b.projectiles = b.projectiles.filter((p) => !this.orbit!.takes(p)); // 아스테르와 리엔의 탄은 orbitfx 가 그린다
      if (this.basic) b.projectiles = this.basic.take(b.projectiles); // 나머지 영웅의 탄은 무기 끝에서 나가게 basicfx 가 그린다
      const lit = this.basic ? b.units.filter((u) => u.muzzleFlash > 0 && this.basic!.armed(u)).map((u) => [u, u.muzzleFlash] as const) : []; for (const [u] of lit) u.muzzleFlash = 0; // 그 번쩍임은 제 포구나 basicfx 에서 난다
      const fxs = b.effects, bits = b.particles, forge = b.forgeFx; if (this.sign) { const q = this.sign.keep(a); b.effects = q.effects; b.particles = q.particles; if (q.forge !== forge) b.forgeFx = q.forge; } // 초기 영웅들의 스킬은 signfx 가 그린다
      const rails = b.rails; if (this.gfx) b.rails = undefined; // 선로는 groundfx 가 그리므로 원작 선로 그림은 끈다
      try { this.b3d?.render(b, this.cam, this.vp, this.overlay, THEME, this.real, null); this.troupe?.sweep(this.real, this.standing); } finally { b.units = all; b.rails = rails; b.effects = fxs; b.particles = bits; if (forge) b.forgeFx = forge; b.projectiles = shots; for (const [u, k] of lit) u.muzzleFlash = k; }
      this.draw();
      this.fails = 0;
    } catch (e) {
      if (++this.fails === 1) console.error('[아레나] 그리기 실패', e);
      if (this.fails > 30) { cancelAnimationFrame(this.raf); this.onLost?.(e); }
    }
    back(); b.shake = this.shook;
    this.hud += dt;
    if (this.hud >= 0.1) { this.hud = 0; for (const f of this.subs) f(); }
  }

  /** 야누의 층 · 아이언클레드의 공성 모드 · 미로가 다른 차원으로 보낸 몸 */
  private phaseMood(u: UnitState, h: HeroSt): Partial<Mood> {
    const a = this.a, gone = away(a, u) ? (a.info.get(u.uid)?.sent ? 1.05 : 0.5) : 0;
    // 오드라: 짧은 갱도와 지반 붕락은 제 동작이 몸을 낮춘다. 입구에서 입구로 건너가는 동안만 묻어 둔다
    if (h.trip?.kind === 'dig') return { gone, sink: h.trip.mouth !== null && a.b.time > h.trip.at + 0.12 ? 1 : 0 };
    if (h.def.key === 'janu') return { gone, hit: h.shade ? 1 : 0, shade: h.shade ? 1 : 0, both: marching(a, h) ? 1 : 0 };
    if (h.def.key === 'aurea') return { gone, ...pansOf(a, h) };
    // 셀린: 변이한 몸은 조금, 대변이한 몸은 더 크다. 모형은 mutate 로 자란 껍질을 드러낸다
    if (h.def.key === 'selin') { const on = mutated(a, h); return { gone, size: (1 + 0.022 * forgeOf(h)) * (h.dread.form?.woke ? 1.2 : on ? 1.08 : 1), mutate: on ? 1 : 0 }; }
    return { gone, post: sieged(a, h) ? 1 : 0 };
  }
  private moveWorks(dt: number): void {
    const b3 = this.b3d; if (!b3) return;
    const me = bodyOf(this.a, this.a.heroes[0]), at = me ? bushAt(me.pos) : -1;
    this.grass.forEach((g, i) => g.update(this.real, i === at, dt)); this.scene?.update(this.real, gateOpen(this.a)); this.props?.update(this.a.props, this.a.b.time, this.real);
    this.tend(); this.brood?.update(this.a, this.real); this.phase?.update(this.a, this.real);
    const eye = b3.lens();
    for (const w of this.works) {
      const c = w.model, u = unitOf(this.a, w.uid), o = c.root.position;
      if (u && u.hitFlash > 0.1) c.hit();
      if (u && u.cooldown > (w.cd ?? 0) + 0.3) c.fire();
      w.cd = u?.cooldown;
      c.away(offscreen(eye, o.x, o.y + c.top / 2, o.z, c.top * 1.8 + 16));
      c.update(u ? baseStage(u.hp, w.max) : 4, dt, this.real, (kind, x, y, z, k) => b3.puff(kind, o.x + x, o.y + y, o.z + z, k));
    }
  }

  /** 끝나고 몇 초 지났나 (결과 창을 띄울 때) */
  get endedFor(): number { return this.endAt < 0 ? -1 : this.real - this.endAt; }

  /* ───────────── 덧그림 ───────────── */

  private at(p: Vec2, h = 0): Vec2 | null { return this.b3d?.project(p.x, p.y, h) ?? null; }

  private poly(pts: Vec2[]): boolean {
    const g = this.top, b = this.b3d, k = b?.unit ?? 0; let ok = false;
    g.beginPath();
    for (const p of pts) { const y = b?.heightAt(p.x * k, p.y * k) || 0, s = this.at(p, y < PIT ? -y : 0); if (!s) return false; if (ok) g.lineTo(s.x, s.y); else { g.moveTo(s.x, s.y); ok = true; } }
    g.closePath();
    return ok;
  }
  /** p 에서 q 까지, 반폭 w 의 곧은 띠 */
  private band(p: Vec2, q: Vec2, w: number): boolean { const l = Math.hypot(q.x - p.x, q.y - p.y) || 1, x = -(q.y - p.y) / l * w, y = (q.x - p.x) / l * w; return this.poly([{ x: p.x + x, y: p.y + y }, { x: q.x + x, y: q.y + y }, { x: q.x - x, y: q.y - y }, { x: p.x - x, y: p.y - y }]); }
  private circle(c: Vec2, r: number): boolean {
    return this.poly(Array.from({ length: 40 }, (_, i) => ({ x: c.x + Math.cos(i / 40 * Math.PI * 2) * r, y: c.y + Math.sin(i / 40 * Math.PI * 2) * r })));
  }

  private draw(): void {
    const g = this.top, { width: W, height: H, dpr } = this.vp, a = this.a, me = a.heroes[0], mine = bodyOf(a, me);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    g.lineJoin = 'round'; g.textBaseline = 'middle';

    // 적 포탑 사거리: 가까이 가면 붉은 고리. 나를 노리면 진해진다
    if (mine) for (const t of [...a.b.units, a.cores.enemy]) {
      if (t.side !== 'enemy' || t.hp <= 0) continue;
      const k = kindOf(a, t); if (k !== 'tower' && k !== 'core') continue;
      const R = t.stats.attackRange + t.radius + mine.radius, d = dist(t.pos, mine.pos);
      if (d > R + 190) continue;
      const hot = t.targetUid === mine.uid;
      if (this.circle(t.pos, R)) { g.strokeStyle = hot ? 'rgba(255,70,50,0.95)' : 'rgba(255,120,90,0.45)'; g.lineWidth = hot ? 3 : 1.6; g.stroke(); if (hot) { g.fillStyle = 'rgba(255,60,40,0.07)'; g.fill(); } }
      if (hot) { const p = this.at(t.pos, 5), q = this.at(mine.pos, 2); if (p && q) { g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); this.ink('rgba(255,84,62,0.95)', 3); } }
    }
    this.grounds(); this.warn(mine); this.drawAim(mine);
    // 내가 노리는 적: 발밑 고리
    const mark = mine && unitOf(a, mine.targetUid);
    const zone = a.gate?.pos; if (zone && this.circle(zone, ZONE_R)) { const [c, f] = a.gate!.held === 'player' ? ['#58b7ff', 'rgba(88,183,255,0.14)'] : a.gate!.held === 'enemy' ? ['#ff6a4d', 'rgba(255,106,77,0.14)'] : ['#ffe08a', 'rgba(255,224,138,0.12)']; this.ink(c, 4, f); } // 관문: 차지할 자리
    if (mine && mark && mark.side !== mine.side && seen(a, 'player', mark) && dist(mark.pos, mine.pos) < mine.stats.attackRange + mark.radius + 200 && this.circle(mark.pos, mark.radius + 9)) this.ink('#ffe08a', 3); // 모래땅·눈밭에서도 보이게 어두운 테를 두른다

    this.myPlace(mine);

    // 체력 막대: 병사 → 건물 → 영웅 → 내 영웅 순으로 (내 것이 맨 위)
    const list = [...a.b.units, a.cores.player, a.cores.enemy].filter((u) => u.hp > 0 && kindOf(a, u) !== 'decor' && !(a.info.get(u.uid)?.sent && !heroOf(a, u)) && seen(a, 'player', u));
    const rank = (u: UnitState) => { const k = kindOf(a, u); return k === 'hero' ? (heroOf(a, u)?.me ? 4 : u === mark ? 3 : 2) : k === 'tower' || k === 'core' ? 1 : 0; };
    list.sort((p, q) => rank(p) - rank(q) || p.pos.y - q.pos.y);
    this.pillars(); this.binds(); this.bursts(); this.plight(mine, W, H); this.spread(list, W, H, this.held(mark?.uid ?? -1));
    this.notes.length = 0; for (const u of list) this.bar(u, W, H, u === mark && mark.side !== mine?.side); this.drawPlight();
    this.captions(W, H);
    this.digits.take(a.popups, a.b.time, (id) => unitOf(a, id)?.stats.maxHp ?? 0); if (!bodyOf(a, a.heroes[0])) this.digits.hush(); // 내가 쓰러지면 떠 있던 알림을 걷는다: 곧 그 자리에 부활 창이 뜬다
    this.digits.draw(g, this.letters, dpr, a.b.time, this.real, this.boxes, { W, H, reach: 64 }, (id) => { const u = unitOf(a, id); return u && seen(a, 'player', u) ? u.pos : null; }, (p) => this.at(p, 4));
    // 귀환: 발밑에 차오르는 고리
    if (mine && me.recallAt) { const s = this.at(mine.pos), k = 1 - (me.recallAt - a.b.time) / RECALL; if (s) { g.beginPath(); g.ellipse(s.x, s.y, 46, 26, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); g.strokeStyle = '#9adfff'; g.lineWidth = 5; g.stroke(); } }
  }

  /** 뜨는 숫자 (numbers.ts) */ private readonly digits = new Numbers();
  /** 레벨 글과 별다리 글: 이름표, 괴수 글, 단추를 피해 놓고, 놓은 자리는 숫자도 피하게 알린다 */
  private readonly signs = new Nudge<string>();
  /** 이번 장면에 적힌 괴수 글의 네모 */ private notes: Box[] = [];
  private captions(W: number, H: number): void {
    const all = [...this.boxes, ...this.notes, ...deck(W, H), ...(this.digits.note ? [this.digits.note] : [])], put = (key: string, reach: number) => (r: Box) => this.signs.put(key, r, all, { W, H, reach }); this.signs.begin(this.real);
    const b = drawLevel(this.top, this.a, (p) => this.at(p), this.letters, this.vp.dpr, put('level', 320)); if (b) { all.push(b); this.boxes.push(b); }
    this.device(put); this.signs.end();
  }

  /** 식물 모형을 판에 맞춘다: 심기면 돋고, 단계가 바뀌면 자라고, 맞으면 떨고, 꺾이면 쓰러진다. 못 보는 적의 식물은 감춘다 */
  private tend(): void {
    const a = this.a, b3 = this.b3d, now = a.b.time; if (!b3) return;
    if (this.garden.size) sway(this.real);
    for (const u of a.b.units) {
      const i = a.info.get(u.uid); if (!i?.plant || u.hp <= 0) continue;
      let g = this.garden.get(u.uid);
      if (!g) { g = { p: new Plant(u.side === 'player', u.uid), hp: u.hp }; this.garden.set(u.uid, g); b3.stand(g.p.root, u.pos.x, u.pos.y); g.p.set(i.plant.stage as Stage, now, now - i.plant.next + GARDEN.stay[i.plant.stage] > 1); }
      else g.p.set(i.plant.stage as Stage, now);
      if (u.hp < g.hp - 0.5) g.p.hit(now, Math.min(1, 0.4 + (g.hp - u.hp) / u.stats.maxHp * 3));
      g.hp = u.hp; g.p.root.visible = seen(a, 'player', u);
    }
    for (const [uid, g] of this.garden) {
      const u = unitOf(a, uid); if (!u || u.hp <= 0) g.p.fall(now);
      g.p.update(now); if (g.p.gone) { g.p.dispose(); this.garden.delete(uid); }
    }
  }
  /** 땅에 남은 자리: 선로(걸음이 빨라지는 띠), 어둠, 꽃가루 폭풍. 끝날 무렵 옅어진다 */
  private grounds(): void {
    if (this.gfx) return; // 입체 그림이 대신한다 (못 세웠을 때만 평면으로 그린다)
    const g = this.top, a = this.a, now = a.b.time;
    for (const f of a.fields) {
      const k = Math.min(1, (now - f.at) / 0.35, (f.until - now) / 0.6); if (k <= 0) continue;
      const mine = f.side === 'player';
      if (f.to) {
        const l = dist(f.pos, f.to) || 1, nx = -(f.to.y - f.pos.y) / l * f.r, ny = (f.to.x - f.pos.x) / l * f.r;
        if (!this.poly([{ x: f.pos.x + nx, y: f.pos.y + ny }, { x: f.to.x + nx, y: f.to.y + ny }, { x: f.to.x - nx, y: f.to.y - ny }, { x: f.pos.x - nx, y: f.pos.y - ny }])) continue;
        g.globalAlpha = k; g.fillStyle = mine ? 'rgba(255,190,120,0.16)' : 'rgba(255,120,90,0.13)'; g.fill(); g.strokeStyle = mine ? 'rgba(255,200,140,0.6)' : 'rgba(255,130,100,0.55)'; g.lineWidth = 1.6; g.stroke();
      } else if (f.kind === 'dark') {
        if (!this.circle(f.pos, f.r)) continue;
        g.globalAlpha = k; g.fillStyle = 'rgba(10,6,24,0.46)'; g.fill(); g.strokeStyle = mine ? 'rgba(190,160,255,0.9)' : 'rgba(255,150,110,0.9)'; g.lineWidth = 2.5; g.stroke();
        if (this.circle(f.pos, f.r * 0.93)) { g.strokeStyle = 'rgba(255,176,74,0.35)'; g.lineWidth = 1.2; g.stroke(); } // 해를 가린 금빛 테
      } else {
        if (!this.circle(f.pos, f.r)) continue;
        g.globalAlpha = k; g.fillStyle = mine ? 'rgba(255,194,74,0.10)' : 'rgba(255,150,90,0.10)'; g.fill(); g.strokeStyle = mine ? 'rgba(255,205,110,0.8)' : 'rgba(255,140,100,0.8)'; g.lineWidth = 2; g.setLineDash([10, 8]); g.lineDashOffset = -this.real * 30; g.stroke(); g.setLineDash([]);
      }
    }
    g.globalAlpha = 1;
  }
  /** 적의 위험한 자리에 두르는 붉은 테. 내가 들어가 있거나 발이 닿을 만하면 더 굵고 진하다 (danger.ts) */
  private readonly hot: Zone[] = [];
  private warn(me: UnitState | null): void {
    const g = this.top;
    for (const z of dangers(this.a, me?.pos ?? this.cam, this.hot)) {
      const close = me ? Math.max(0, Math.min(1, 1 - (gapTo(z, me.pos) - me.radius) / 60)) : 0; if (!(z.to ? this.band(z.pos, z.to, z.wide!) : this.circle(z.pos, z.r))) continue;
      g.globalAlpha = z.k; g.fillStyle = `rgba(255,40,24,${0.05 + 0.09 * close})`; g.fill(); g.strokeStyle = 'rgba(30,4,2,0.55)'; g.lineWidth = 5 + 2 * close; g.stroke(); g.strokeStyle = `rgba(255,72,48,${0.75 + 0.25 * close})`; g.lineWidth = 2.5 + 1.5 * close; g.stroke();
    }
    g.globalAlpha = 1;
  }
  /** 별다리 장치와 거울탑의 글: 이름과 지금 할 일. 둘레에 선 영웅의 이름표와 겹치지 않게 아래쪽 허공 위에 쓰고, 단추 밑에 깔리면 비켜 쓴다 */
  private device(put: (key: string, reach: number) => (r: Box) => { dx: number; dy: number; free: boolean }): void {
    const D = MAP.skyway, M = MAP.mirrors;
    if (this.skyway && D) this.plate(skywayWord(this.a), { x: D.at.x, y: D.at.y + D.r + 62 }, put('device', 260));
    if (this.mirrors && M) for (const n of BOTH) this.plate(mirrorWord(this.a, n), { x: M.at[n].x, y: M.at[n].y + M.r + 34 }, put(`mirror${n}`, 200), true);
  }
  private plate(w: { name: string; text: string; color: string } | null, p: Vec2, put: (r: Box) => { dx: number; dy: number; free: boolean }, back = false): void {
    if (!w) return; const s = this.at(p, 0); if (!s || s.x < -40 || s.x > this.vp.width + 40 || s.y < -20 || s.y > this.vp.height + 40) return;
    const rings = [['rgba(8,10,20,0.88)', 4]] as const, A: Lettering = { weight: 700, px: 16, fill: w.color, rings }, B: Lettering = { weight: 600, px: 14, fill: '#f3eee0', rings }, dpr = this.vp.dpr, half = Math.max(this.letters.width(w.name, A, dpr), this.letters.width(w.text, B, dpr)) / 2 + 4;
    const o = put({ x0: s.x - half, x1: s.x + half, y0: s.y - 30, y1: s.y + 11 }); if (!o.free) return; // 놓을 데가 없으면 쓰지 않는다. 장치가 깨어 있는지는 작은 지도에도 보인다
    this.boxes.push({ x0: s.x - half + o.dx, x1: s.x + half + o.dx, y0: s.y - 30 + o.dy, y1: s.y + 11 + o.dy }); // 뜨는 숫자가 이 글을 덮지 않게
    if (back) { const g = this.top; g.fillStyle = 'rgba(10,17,32,0.66)'; g.beginPath(); g.rect(s.x - half - 6 + o.dx, s.y - 36 + o.dy, half * 2 + 12, 46); g.fill(); } // 줄무늬 차양 위에 놓여도 읽히게
    this.letters.put(this.top, w.name, A, dpr, s.x + o.dx, s.y - 18 + o.dy); this.letters.put(this.top, w.text, B, dpr, s.x + o.dx, s.y + o.dy);
  }
  /** 머리 위 작은 이름표 */
  private tag(t: string, x: number, y: number, color: string): void { this.letters.put(this.top, t, small(600, 12, color), this.vp.dpr, x, y - 16); }
  /** 식물 이름표: 단계 이름과, 다음 단계(나무는 시듦)까지 남은 시간 */
  private plantTag(u: UnitState, x: number, y: number): void {
    const p = this.a.info.get(u.uid)?.plant; if (p) this.tag(`${GARDEN.names[p.stage]} ${Math.max(0, p.next - this.a.b.time).toFixed(0)}초`, x, y, u.side === 'player' ? '#c9f0a8' : '#ffc9b8');
  }

  /** 조준 표시 한 획: 옅게 채우고, 어두운 테두리 위에 굵은 선 */
  private ink(line: string, w = 3, fill = ''): void {
    const g = this.top; if (fill) { g.fillStyle = fill; g.fill(); }
    g.strokeStyle = 'rgba(8,10,12,0.62)'; g.lineWidth = w + 3; g.stroke(); g.strokeStyle = line; g.lineWidth = w; g.stroke();
  }

  private drawAim(u: UnitState | null): void {
    // 「여기로」 자리: 동료가 따르는 동안 땅에 고리를 남긴다
    const o = this.a.order; if (o?.kind === 'here' && o.who.length && this.a.b.time < o.until && !this.a.winner) {
      const w = (this.a.b.time * 0.9) % 1; if (this.circle(o.pos, 46)) this.ink('rgba(255,224,138,0.9)', 2.5, 'rgba(255,224,138,0.1)');
      if (this.circle(o.pos, 46 + w * 40)) { this.top.strokeStyle = `rgba(255,224,138,${(1 - w) * 0.7})`; this.top.lineWidth = 2; this.top.stroke(); }
    }
    const age = (this.real - this.ping.at) / 0.45; if (age < 1 && this.circle(this.ping, 26 * (1 - age * 0.7))) { this.top.strokeStyle = `rgba(123,224,138,${1 - age})`; this.top.lineWidth = 3; this.top.stroke(); }
    const eye = this.siege ? this.work : this.prey !== null ? unitOf(this.a, this.prey) : null; if (eye && this.circle(eye.pos, eye.radius + 14)) { this.top.strokeStyle = 'rgba(255,106,77,0.9)'; this.top.lineWidth = 2.5; this.top.stroke(); }
    if (!this.aim || !u) return;
    const A = this.a, h = A.heroes[0], s = skillNow(A, h, this.aim.slot), ok = canCast(A, h, this.aim.slot) && !this.aim.cancel;
    if (s.id !== 'discharge' && this.circle(u.pos, s.range)) this.ink('rgba(240,234,218,0.8)', 2.5, 'rgba(255,255,255,0.045)');
    const to = s.aim === 'self' ? u.pos : this.aimPoint()!, w = Math.atan2(to.y - u.pos.y, to.x - u.pos.x), c = Math.cos(w), n = Math.sin(w), k = s.size / 2, r = s.range, half = s.size * Math.PI / 180;
    // 지금 겨눈 모양에 닿는 적
    // 아레: 겨눈 쪽을 가로막는 선과, 나와 고른 자리 가운데에 솟을 둥근 벽
    const cut = s.id === 'drawline' ? [{ x: to.x + n * s.size, y: to.y - c * s.size }, { x: to.x - n * s.size, y: to.y + c * s.size }] : null, mid = s.id === 'duelring' ? { x: (u.pos.x + to.x) / 2, y: (u.pos.y + to.y) / 2 } : to;
    const rods = s.id === 'discharge' ? rodsOf(A, h) : null; // 이르마: 방전은 서 있는 피뢰침마다 터진다
    const inside = (t: UnitState): boolean => {
      if (rods) return rods.some((q) => dist(t.pos, q.pos) <= SURGE.r + t.radius);
      if (cut) return segD2(t.pos, cut[0], cut[1]) <= (LINE.wide + t.radius) ** 2; if (s.id === 'duelring') return !!heroOf(A, t) && dist(t.pos, mid) < RING.r - 10;
      if (s.aim !== 'dir') return dist(t.pos, to) <= s.size + t.radius;
      const x = t.pos.x - u.pos.x, y = t.pos.y - u.pos.y, along = x * c + y * n, off = Math.abs(-x * n + y * c);
      return s.cone ? Math.hypot(x, y) <= r + t.radius && (Math.hypot(x, y) <= t.radius || Math.abs(Math.atan2(off, along)) <= half + Math.asin(Math.min(1, t.radius / Math.hypot(x, y)))) : along >= -t.radius && along <= r + t.radius && off <= k + t.radius;
    };
    const mark = s.id === 'hookline' && ok ? hookMark(A, h, to) : null; // 타래: 갈고리에 걸릴 하나를 미리 보여 준다
    const one = isLone(s.id) || s.id === 'hookline', only = mark ? (mark.who === 'mate' ? null : mark.u) : one ? loneHit(A, h, u, s, to) : null; // 한 적만 맞히는 스킬은 그 하나에만 고리를 두른다
    const hits = ok && s.use !== 'buff' && s.use !== 'call' && s.use !== 'aid' && s.use !== 'path' ? A.b.units.filter((t) => t.side !== u.side && t.hp > 0 && seen(A, 'player', t) && !inSky(A, t) && (one ? t === only : inside(t))) : [];
    const line = !ok ? 'rgba(205,205,205,0.75)' : mark?.who === 'mate' ? '#ffffff' : hits.length ? '#ff7a4d' : '#ffe9a8', fill = !ok ? 'rgba(160,160,160,0.14)' : hits.length ? 'rgba(255,110,60,0.26)' : 'rgba(255,214,120,0.18)';
    const fan = Array.from({ length: 9 }, (_, i) => w - half + half * i / 4).map((q) => ({ x: u.pos.x + Math.cos(q) * r, y: u.pos.y + Math.sin(q) * r }));
    const shape = cut ? this.band(cut[0], cut[1], LINE.wide) : s.aim !== 'dir' ? this.circle(mid, s.size) : s.cone ? this.poly([{ ...u.pos }, ...fan])
      : this.poly([{ x: u.pos.x - n * k, y: u.pos.y + c * k }, { x: u.pos.x - n * k + c * r, y: u.pos.y + c * k + n * r }, { x: u.pos.x + n * k + c * r, y: u.pos.y - c * k + n * r }, { x: u.pos.x + n * k, y: u.pos.y - c * k }]);
    if (rods) { for (const q of rods) if (this.circle(q.pos, SURGE.r)) this.ink(line, 3, fill); } else if (shape) this.ink(line, 3, fill);
    for (const t of hits) if ((one || heroOf(A, t)) && this.circle(t.pos, t.radius + 12)) this.ink('#ffffff', 2.5);
    if (mark) this.hookRing(u.pos, mark.u, mark.who);
    const swap = s.id === 'standin' && ok ? tradeMark(A, h, to) : null; if (swap) this.hookRing(u.pos, swap, 'mate'); // 모스: 누구와 자리를 바꿀지 미리 보여 준다
  }
  /** 걸릴 이에게 이어지는 줄과 고리. 우리 편은 흰 겹고리, 적은 붉은 고리에 바깥으로 선 가시, 병사는 가는 고리 하나 */
  private hookRing(from: Vec2, t: UnitState, who: 'mate' | 'foe' | 'troop'): void {
    const g = this.top, c = who === 'mate' ? '#ffffff' : who === 'foe' ? '#ff5a44' : '#ffd9a0', r = t.radius + 13; g.save(); g.lineCap = 'round';
    g.setLineDash([9, 7]); g.lineDashOffset = -this.real * 40; if (this.poly([{ ...from }, { ...t.pos }])) { g.lineWidth = 6; g.strokeStyle = 'rgba(20,12,8,0.6)'; g.stroke(); g.lineWidth = 3; g.strokeStyle = c; g.stroke(); } g.setLineDash([]);
    if (this.circle(t.pos, r)) { g.lineWidth = 7; g.strokeStyle = 'rgba(20,12,8,0.6)'; g.stroke(); g.lineWidth = who === 'troop' ? 2.5 : 4; g.strokeStyle = c; g.stroke(); }
    if (who === 'mate' && this.circle(t.pos, r + 8)) { g.lineWidth = 2.5; g.strokeStyle = c; g.stroke(); }
    if (who === 'foe') for (let i = 0; i < 12; i++) { const w = i / 12 * Math.PI * 2 + this.real * 0.8, at = (q: number, l: number): Vec2 => ({ x: t.pos.x + Math.cos(w + q) * l, y: t.pos.y + Math.sin(w + q) * l }); if (this.poly([at(-0.1, r), at(0, r + 10), at(0.1, r)])) { g.fillStyle = c; g.fill(); } }
    g.restore();
  }

  /* ───────────── 맞은 티 ───────────── */

  /** 잃은 체력: 잠깐 밝게 남았다가 줄어든다. k 는 크게 맞은 번쩍임 0~1 */
  private lost = new Map<number, { hp: number; v: number; from: number; at: number; big: number; k: number; t: number }>();
  private loss(u: UnitState): { v: number; k: number; fresh: boolean } {
    const now = this.real; let g = this.lost.get(u.uid); if (!g || now - g.t > 1) this.lost.set(u.uid, g = { hp: u.hp, v: u.hp, from: -9, at: -9, big: -9, k: 0, t: now });
    const dt = Math.min(0.1, now - g.t), max = u.stats.maxHp, drop = (g.hp - u.hp) / max; g.t = now;
    if (drop > 0.002) { if (now - g.at > 0.5) g.from = now; g.at = now; if (drop > 0.05) { g.big = now; g.k = Math.min(1, 0.45 + drop * 3); } } g.hp = u.hp;
    // 이어서 맞는 동안은 한데 모아 보여 주되 1초를 넘기지 않는다
    if (now > Math.min(g.at + 0.38, g.from + 1)) g.v += (u.hp - g.v) * (1 - Math.exp(-dt * 8)); g.v = Math.max(u.hp, g.v);
    return { v: Math.min(1, g.v / max), k: Math.max(0, 1 - (now - g.big) / 0.26) * g.k, fresh: now - g.at < 0.12 };
  }
  /** 체력 칸을 채운다: 남은 체력, 방금 잃은 몫, 번쩍임 */
  private fill(u: UnitState, x: number, y: number, w: number, h: number, r: number, color: string): void {
    const g = this.top, d = this.loss(u); g.fillStyle = color; g.fillRect(x, y, w * r, h);
    if (d.v > r + 0.004) { g.fillStyle = d.fresh ? '#ffffff' : '#ffd9a0'; g.fillRect(x + w * r, y, w * (d.v - r), h); }
    if (d.k > 0) { g.fillStyle = `rgba(255,255,255,${0.75 * d.k})`; g.fillRect(x, y, w * r, h); g.strokeStyle = `rgba(255,255,255,${d.k})`; g.lineWidth = 2.5; g.strokeRect(x - 2, y - 2, w + 4, h + 4); }
  }
  /** 스킬이 맞은 자리: 스킬 빛깔의 섬광과 튀는 살 */
  private bursts(): void {
    const g = this.top, a = this.a;
    for (const u of a.b.units) {
      const s = a.info.get(u.uid)?.struck; if (!s || !seen(a, 'player', u)) continue; const e = (a.b.time - s.at) / 0.34; if (e < 0 || e >= 1) continue;
      const c = this.b3d!.anchorOf(u), hero = !!heroOf(a, u), R = (hero ? 46 : 24) * (0.55 + 0.6 * s.k) * Math.min(1.5, Math.max(0.7, this.vp.width / 1180)), o = 1 - (1 - e) ** 3, n = hero ? 9 : 5, seed = s.at * 7.3 + u.uid;
      g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1 - e;
      const glow = g.createRadialGradient(c.x, c.y, 0, c.x, c.y, R * (0.7 + o * 0.5)); glow.addColorStop(0, '#ffffff'); glow.addColorStop(0.28, s.color); glow.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalAlpha = (1 - e) ** 2 * 0.9; g.fillStyle = glow; g.beginPath(); g.arc(c.x, c.y, R * (0.7 + o * 0.5), 0, 7); g.fill();
      g.globalAlpha = 1 - e; g.lineCap = 'round'; g.lineWidth = (hero ? 4 : 2.5) * (1 - e); g.strokeStyle = s.color;
      g.beginPath(); for (let i = 0; i < n; i++) { const t = seed + i / n * Math.PI * 2 + Math.sin(seed * 3 + i * 5) * 0.3, L = R * (0.75 + 0.5 * Math.abs(Math.sin(i * 2.7 + seed))), q = L * o, p = q * 0.55; g.moveTo(c.x + Math.cos(t) * p, c.y + Math.sin(t) * p * 0.85); g.lineTo(c.x + Math.cos(t) * q * 1.25, c.y + Math.sin(t) * q * 1.05); }
      g.stroke(); g.restore();
    }
  }
  /** 묶인 적 발밑의 사슬 고리. 풀릴 때까지 줄어든다 */
  private bound = new Map<number, { until: number; from: number }>();
  private binds(): void {
    const g = this.top, a = this.a, now = a.b.time;
    for (const u of a.b.units) {
      if (!heroOf(a, u) || !stunned(a, u) || frozen(a, u) || !seen(a, 'player', u)) continue; // 얼어붙은 몸은 얼음이 대신한다
      let b = this.bound.get(u.uid); if (!b || b.until < now) this.bound.set(u.uid, b = { until: u.slowUntil, from: now }); if (u.slowUntil > b.until + 0.02) { b.until = u.slowUntil; }
      const k = Math.max(0, Math.min(1, (b.until - now) / Math.max(0.1, b.until - b.from))), R = u.radius + 20, n = 40, m = Math.max(1, Math.round(n * k));
      const P = Array.from({ length: n + 1 }, (_, i) => this.at({ x: u.pos.x + Math.cos(i / n * Math.PI * 2 - Math.PI / 2) * R, y: u.pos.y + Math.sin(i / n * Math.PI * 2 - Math.PI / 2) * R }, 0.15)); if (P.some((p) => !p)) continue;
      const path = (e: number) => { g.beginPath(); for (let i = 0; i <= e; i++) i ? g.lineTo(P[i]!.x, P[i]!.y) : g.moveTo(P[i]!.x, P[i]!.y); };
      g.save(); path(n); g.strokeStyle = 'rgba(12,10,20,0.75)'; g.lineWidth = 8; g.stroke(); path(m); g.setLineDash([9, 5]); g.strokeStyle = '#ffd15c'; g.lineWidth = 5; g.stroke();
      const c = this.b3d!.anchorOf(u); g.setLineDash([7, 4]); g.lineWidth = 3; g.strokeStyle = 'rgba(255,209,92,0.85)'; for (const i of [5, 15, 25, 35]) { g.beginPath(); g.moveTo(P[i]!.x, P[i]!.y); g.lineTo(c.x, c.y); g.stroke(); } g.restore();
    }
  }
  /** 레벨이 오르면 발밑에서 빛기둥이 솟는다 */
  private pillars(): void {
    const g = this.top, a = this.a;
    for (const h of a.heroes) {
      const e = (a.b.time - h.levelAt) / 0.95, u = bodyOf(a, h); if (e < 0 || e >= 1 || !u || !seen(a, 'player', u)) continue;
      const p = this.at(u.pos); if (!p) continue; const w = 30 * (1 - e * 0.6), top = p.y - 210 * Math.min(1, e * 4), fade = g.createLinearGradient(0, p.y, 0, top); fade.addColorStop(0, h.def.color); fade.addColorStop(1, 'rgba(0,0,0,0)');
      g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = (1 - e) * 0.8; g.fillStyle = fade; g.fillRect(p.x - w, top, w * 2, p.y - top); g.globalAlpha = (1 - e) * 0.9; g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(p.x - w * 0.25, top + (p.y - top) * 0.3, w * 0.5, (p.y - top) * 0.7); g.restore();
    }
  }
  /** 영웅 머리 위 이름표가 놓일 본디 자리 */
  private headY(u: UnitState): { x: number; y: number } | null { const f = this.at(u.pos); if (!f) return null; const m = this.b3d!.anchorOf(u); return { x: f.x, y: Math.max(24, f.y - (f.y - m.y) * 2 - 20) }; }
  /** 포탑·본진 체력 칸의 높이와, 딸린 글자까지 싼 네모 */
  /** 앞 포탑에 가려 아직 못 부수는 적 건물인가. 우리 건물에는 알릴 것이 없으므로 글도 잿빛도 쓰지 않는다 */
  private shut(u: UnitState): boolean { return u.side === 'enemy' && guarded(this.a, u); }
  /** 포탑의 글 한 줄이 단추나 화면 칸 밑에 깔리는가 */
  private lidded(x: number, y: number): boolean { return this.corner.some((o) => x + 60 > o.x0 && x - 60 < o.x1 && y + 8 > o.y0 && y - 8 < o.y1); }
  /** 본진의 띠는 꼭대기가 아니라 몸 가운데에 둔다: 뒤쪽 쉼터에 선 영웅을 가리지 않게 */
  private workBox(u: UnitState, foot: Vec2, topY: number): { y: number; box: Box } {
    const core = kindOf(this.a, u) === 'core', w = core ? 190 : 96, lock = this.shut(u);
    const y = Math.max(40, (this.at(u.pos, kindOf(this.a, u) === 'core' ? 9 : this.works.find((q) => q.uid === u.uid)?.model.top ?? this.garden.get(u.uid)?.p.top ?? 8)?.y ?? topY) - 14), half = Math.max(w / 2 + 3, lock ? 64 : 0);
    return { y, box: { x0: foot.x - half, x1: foot.x + half, y0: y - (core ? 27 : lock ? 20 : 3), y1: y + (core && lock ? 30 : 11) } };
  }
  /** 영웅의 체력 띠가 앉은 높이 (perch.ts) */
  private readonly tags = new Perches();
  /** 영웅의 이름 줄. 글이 짧아져도 자리는 천천히 줄여, 상태가 켜졌다 꺼질 때 이웃 이름표가 들썩이지 않게 한다 */
  private title = new Map<number, { name: string; told: boolean; half: number }>();
  /** 이번 장면에 놓인 이름표 네모들. 숫자와 다른 글이 이것들을 피해 뜬다 */
  private boxes: Box[] = [];
  /** 첫판 안내 카드가 놓인 자리. 괴수와 영웅의 이름표가 이것을 피해 선다 (GuideCard.tsx 가 적는다) */ card: Box | null = null;
  /** 위쪽 가운데 알림 줄이 놓인 자리 (Hud 의 Notes 가 적는다). 이름표가 그 밑에 깔리지 않게 비킨다 */ note: Box | null = null;
  /** 작은 지도, 동료 칸, 내 정보, 단추가 놓인 자리 (Hud 의 Allies 가 적는다). 영웅 이름표는 비켜 서고 괴수 글은 옅어진다 */ corner: Box[] = [];
  /**
   * 영웅의 체력 띠를 머리 위에 앉힌다 (perch.ts). 내 것을 가장 먼저, 내가 노리는 적을 그다음에, 나머지는 번호 순으로(차례가 뒤바뀌며 튀지 않게) 앉힌다.
   * 띠를 모두 앉힌 뒤에 이름이 들어갈 자리를 보고, 다른 띠나 이름에 가리는 이름은 옅어진다.
   */
  private spread(list: UnitState[], W: number, H: number, prey: number): void {
    const a = this.a, shown: Box[] = [], lids = [topBar(W, !!a.gate, H), ...(this.note ? [this.note] : []), ...(this.card ? [this.card] : [])];
    for (const u of list) { const k = kindOf(a, u); if (k !== 'tower' && k !== 'core') continue; const f = this.at(u.pos); if (!f || f.x < -120 || f.x > W + 120) continue; const m = this.b3d!.anchorOf(u); shown.push(this.workBox(u, f, f.y - (f.y - m.y) * 2).box); }
    shown.push(...lids, ...this.corner); if (this.woe) shown.push(this.woe.box); // 내가 묶인 까닭과 남은 시간
    const dt = this.tags.begin(this.real), turn = (u: UnitState) => (heroOf(a, u)?.me ? 0 : u.uid === prey ? 1 : 2), heroes = list.filter((q) => kindOf(a, q) === 'hero').sort((p, q) => turn(p) - turn(q) || p.uid - q.uid);
    const bars: Box[] = [], sat: Array<{ uid: number; name: Box; bar: Box }> = [];
    for (const u of heroes) {
      const p = this.headY(u), h = heroOf(a, u); if (!p || !h || p.x < -90 || p.x > W + 90 || p.y > H + 60) continue;
      const t = this.titleOf(u, h, dt), r: Box = { x0: p.x - 60, x1: p.x + 59, y0: p.y - 4, y1: p.y + 16 }, s = this.tags.put(u.uid, r, lids, bars);
      bars.push({ ...r, y0: r.y0 + s.to, y1: r.y1 + s.to }); const y = p.y + s.dy, bar = { ...r, y0: y - 4, y1: y + 16 };
      sat.push({ uid: u.uid, bar, name: { x0: p.x - t.half, x1: p.x + t.half, y0: y - 20, y1: y - 4 } }); shown.push(bar);
      if (h.me && !inSky(a, u)) shown.push(this.bodyBox(u));
    }
    const over = (p: Box, q: Box) => p.x1 > q.x0 && p.x0 < q.x1 && p.y1 > q.y0 && p.y0 < q.y1, names: Box[] = [];
    for (const o of sat) { const clear = !lids.some((q) => over(o.name, q)) && !sat.some((q) => q !== o && over(o.name, q.bar)) && !names.some((q) => over(o.name, q)); this.tags.name(o.uid, clear); if (clear) { names.push(o.name); shown.push(o.name); } }
    this.tags.end(); this.boxes = shown;
  }
  /** 내 몸이 선 네모. 남의 이름표와 뜨는 숫자가 몸을 덮지 않고 둘레로 비켜 서게 한다 */
  private bodyBox(u: UnitState): Box { const f = this.at(u.pos)!, m = this.b3d!.anchorOf(u); return { x0: f.x - 18, x1: f.x + 18, y0: f.y - (f.y - m.y) * 1.8, y1: f.y + 4 }; }
  /** 내 영웅이 화면 가로 어디에 서 있나 (화면 점). 쓰러져 있으면 null. 본진에서는 화면이 더 밀리지 않아 왼쪽에 치우친다 (GuideCard) */
  get myX(): number | null { const u = bodyOf(this.a, this.a.heroes[0]); return u && u.hp > 0 ? this.at(u.pos)?.x ?? null : null; }
  /** 내 자리: 영웅들이 엉키면 내 발밑에 연두 고리를 두른다. 둘레가 비면 스러진다 */ private crowd = 0;
  private myPlace(u: UnitState | null): void {
    const on = !!u && !inSky(this.a, u) && crowded(this.a, u); this.crowd = Math.max(0, Math.min(1, this.crowd + (on ? 0.12 : -0.05))); if (!u || this.crowd <= 0) return;
    this.top.globalAlpha = this.crowd; if (this.circle(u.pos, u.radius + 14)) this.ink(MINE, 4); this.top.globalAlpha = 1;
  }
  /** 내가 묶이거나 느려졌을 때 발밑에 까닭과 남은 시간을 적는다 (mystate.ts). 놓을 자리를 먼저 잡아 이름표와 숫자가 비켜 서게 한다 */
  private readonly woes = new PlightWatch(); private woe: { p: PlightNow; more: boolean; x: number; box: Box } | null = null; private readonly purse = new PurseWatch(); private readonly gang = new GangWatch(); private readonly homing = new HomeWatch();
  private plight(u: UnitState | null, W: number, H: number): void {
    const p = this.woes.step(u && plightOf(this.a, u), this.a.b.time), s = p && u && this.at(u.pos); this.woe = null; if (!p || !u || !s) return;
    const now = this.a.b.time, more = MUTE.has(p.word) && this.asked <= now && now - this.asked < 1.2, w = more ? 148 : p.hard ? 132 : 112, h = more ? 54 : p.hard ? 34 : 28, low = s.y + 34 + (MUTE.has(p.word) ? 54 : h) > H - (isLow(H) ? 92 : 172), y = low ? Math.max(isLow(H) ? 50 : 8, (this.headY(u)?.y ?? s.y) - 28 - h) : s.y + 34, x = clearOfThumb(s.x, w, y + h, W, H); // 화면 아래쪽에 서 있으면 내 정보 칸에 가리므로 머리 위에 적는다. 까닭 줄이 더해져 칸이 커질 때 자리가 튀지 않게 큰 쪽으로 셈한다
    this.woe = { p, more, x, box: { x0: x - w / 2, x1: x + w / 2, y0: y, y1: y + h } };
  }
  private drawPlight(): void {
    const g = this.top, W = this.woe; if (!W) return; const { p, more, x, box: b } = W, w = b.x1 - b.x0, color = p.hard ? '#ffd15c' : '#a9dcff';
    g.fillStyle = 'rgba(10,17,32,0.92)'; g.beginPath(); g.rect(b.x0, b.y0, w, b.y1 - b.y0); g.fill(); if (p.hard) { g.strokeStyle = color; g.lineWidth = 2; g.stroke(); }
    g.font = `700 ${p.hard ? 18 : 14}px 'Pretendard Variable', Pretendard, sans-serif`; g.textAlign = 'center'; g.fillStyle = color; g.fillText(`${p.word} ${Math.max(0.1, p.left).toFixed(1)}초`, x, b.y0 + (b.y1 - b.y0 - (more ? 26 : 6)) / 2 + 1);
    if (more) { g.font = "600 13px 'Pretendard Variable', Pretendard, sans-serif"; g.fillStyle = '#f3eee0'; g.fillText('스킬을 쓸 수 없습니다', x, b.y0 + 35); }
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(b.x0 + 8, b.y1 - 8, w - 16, 4); g.fillStyle = color; g.fillRect(b.x0 + 8, b.y1 - 8, (w - 16) * p.k, 4);
  }
  /** 노리는 적이 잠깐씩 바뀔 때마다 이름표가 자리를 맞바꾸지 않게, 0.5초 넘게 노린 적만 앞세운다 */
  private hold = { uid: -1, next: -1, at: 0 };
  private held(uid: number): number { const h = this.hold; if (uid !== h.next) { h.next = uid; h.at = this.real; } if (this.real - h.at > 0.5) h.uid = uid; return h.uid; }
  /** 영웅의 이름 줄과 그 너비의 반 */
  private titleOf(u: UnitState, h: HeroSt, dt: number): { name: string; told: boolean; half: number } {
    const a = this.a; let t = this.title.get(u.uid); if (!t) this.title.set(u.uid, t = { name: '', told: false, half: 0 });
    // 숨었거나 어둠·연막 속에 있다. 야누는 늘 층 이름이 붙어 있으므로 그 뒤에 나란히 적는다
    const veil = h.side === 'player' && (bushAt(u.pos) >= 0 || shaded(a, u)) && !a.vis.enemy.has(u.uid) ? '숨음' : a.info.get(u.uid)?.dim ? (smoked(a, u) ? '연막' : '어둠') : '';
    const word = away(a, u) ? (a.info.get(u.uid)?.sent ? '저편' : '피신') : h.trip ? (h.trip.kind === 'dig' ? '땅속' : '공중') : frozen(a, u) ? '얼어붙음' : stunned(a, u) && !asleep(a, u) ? '묶임' : rooted(a, u) ? '발 묶임' : dreadWord(a, u) || hatchWord(a, u) || elementsWord(a, u) || outpostWord(a, u) ? dreadWord(a, u) || hatchWord(a, u) || elementsWord(a, u) || outpostWord(a, u) : a.b.time < u.slowUntil && u.slowFactor < 1 ? '느려짐' : h.recallAt ? '귀환 중' : h.boosts.some((x) => x.id === 'shed' && x.until > a.b.time) ? '허물 벗음' : h.side === 'player' && !h.me && orderFor(a, h) ? SIGNALS[a.order!.kind].word : h.hideUntil > a.b.time ? '매복' : sieged(a, h) ? '공성 모드' : h.def.key === 'janu' ? `${marching(a, h) ? '행군' : h.shade ? '그늘의 층' : '빛의 층'}${veil ? ` · ${veil}` : ''}` : veil ? veil : h.def.key === 'ruen' && a.b.time - h.movedAt >= STILL.sec ? '버팀' : h.me && h.dread.bio > 0 ? `생체량 ${h.dread.bio}` : proofWord(a, u) || (h.forge || h.nova ? `벼림 ${forgeOf(h)}` : '');
    const flow = tideWord(a, u), own = flow && relicWord(a, u) ? `${relicWord(a, u)} · ${flow}` : flow || relicWord(a, u), said = !own ? word : !word || word === '느려짐' ? own : `${word} · ${own}`; // 잠식·넋·고철의 겹은 묶임 같은 다른 글과 나란히 적는다
    const rang = [orbitWord(a, u), roveWord(a, u), trekWord(a, u), vigilWord(a, u), musterWord(a, u), errandWord(a, u), fateWord(a, u), huntWord(a, u), duskWord(a, u), towWord(a, u), annalWord(a, u), frontWord(a, u), rowWord(a, u), surgeWord(a, u), gustWord(a, u), boltWord(a, u), writWord(a, u), cheerWord(a, h), boundWord(a, u), gearWord(a, h, u), traitWord(a, u)].filter(Boolean).join(' · '), told = !rang ? said : !said || said === '느려짐' ? rang : `${said} · ${rang}`; // 메아리
    const title = a.gate?.chief === h.id ? `적장 ${h.def.name}` : h.def.name;
    t.name = told ? `${title} · ${told}` : title; t.told = !!told; const w = this.letters.width(t.name, small(700, 14, told ? '#ffd15c' : '#ffffff'), this.vp.dpr) / 2 + 2; t.half = Math.max(w, t.half - 30 * dt); return t;
  }

  /** 괴수 글 두 줄의 짙기 */ private fade = new Map<number, { name: number; gain: number }>();
  private bar(u: UnitState, W: number, H: number, prey = false): void {
    const g = this.top, a = this.a, k = kindOf(a, u), h = heroOf(a, u);
    const foot = this.at(u.pos); if (!foot || foot.x < -90 || foot.x > W + 90 || foot.y < -60 || foot.y > H + 160) return;
    const mid = this.b3d!.anchorOf(u), nest = a.info.get(u.uid)?.nest, topY = foot.y - (foot.y - mid.y) * 2 - (nest ? (nest.giant ? 64 : 30) : 0); // 둥지는 그림이 커서 띠를 꽃잎 위로 올린다
    const r = Math.max(0, u.hp / u.stats.maxHp), color = k === 'beast' ? WILD : h?.me ? (r < LOW ? WEAK : MINE) : u.side === 'player' ? BLUE : RED;
    if (k === 'hero' && h) {
      const o = this.tags.get(u.uid), fx = foot.x + 9, w = 92, x = fx - w / 2, y = Math.max(8, Math.max(24, topY - 20) + (o?.dy ?? 0)), sky = inSky(a, u);
      g.globalAlpha = sky ? (h.me ? 0.8 : 0.5) : 1;
      g.fillStyle = 'rgba(10,17,32,0.88)'; g.beginPath(); g.rect(x - 22, y - 3, w + 25, 18); g.fill();
      if (h.me || prey) { g.strokeStyle = h.me ? color : '#ffe08a'; g.lineWidth = 2; g.stroke(); } // 노리는 적은 발밑 고리와 같은 노란 테
      this.fill(u, x, y, w, 12, r, color);
      // 고치: 남은 만큼 막대 위에 진줏빛 줄
      const c = cocoonOf(a, u); if (c) { g.fillStyle = 'rgba(8,10,12,0.7)'; g.fillRect(x, y - 1, w, 5); g.fillStyle = '#fff2cf'; g.fillRect(x, y - 1, w * Math.min(1, c.hp / c.max), 4); }
      // 체력 300마다 눈금
      g.fillStyle = 'rgba(8,10,12,0.65)';
      for (let v = 300; v < u.stats.maxHp; v += 300) g.fillRect(x + w * v / u.stats.maxHp, y, 1, 7);
      g.font = "700 13px 'Pretendard Variable', Pretendard, sans-serif"; g.textAlign = 'center'; g.fillStyle = '#fff';
      g.fillText(String(h.level), x - 11, y + 6);
      const t = this.title.get(u.uid), L = small(700, 14, t?.told ? '#ffd15c' : '#ffffff');
      g.globalAlpha *= o?.name ?? 1; if (g.globalAlpha < 0.02) { g.globalAlpha = 1; return; } // 이름은 가리면 옅어지고, 띠는 늘 남는다
      if (t?.told) { const q = this.letters.width(t.name, L, this.vp.dpr) / 2 + 5; g.fillStyle = 'rgba(10,17,32,0.62)'; g.beginPath(); g.rect(fx - 9 - q, y - 21, q * 2, 18); g.fill(); } // 상태가 붙은 이름: 밝은 땅과 효과 위에서도 읽히게 옅은 바탕을 깐다
      if (t) this.letters.put(g, t.name, L, this.vp.dpr, fx - 9, y - 12);
      g.globalAlpha = 1;
      return;
    }
    if (k === 'tower' || k === 'core') {
      const core = k === 'core', w = core ? 190 : 96, lock = this.shut(u), y = this.workBox(u, foot, topY).y;
      g.fillStyle = 'rgba(10,17,32,0.85)'; g.beginPath(); g.rect(foot.x - w / 2 - 3, y - 3, w + 6, 14); g.fill();
      this.fill(u, foot.x - w / 2, y, w, 8, r, lock ? '#8a8577' : color);
      g.fillStyle = 'rgba(8,10,12,0.8)'; for (const v of BASE_BREAKS) g.fillRect(foot.x - w / 2 + w * v - 1, y, 2, 8); // 무너지는 단계 눈금
      if (core) {
        g.font = "700 18px 'Pretendard Variable', Pretendard, sans-serif"; g.textAlign = 'center'; g.fillStyle = u.side === 'player' ? '#cfe9ff' : '#ffd2c4'; g.strokeStyle = 'rgba(10,17,32,0.85)'; g.lineWidth = 4;
        g.strokeText(BASE_NAME[u.side], foot.x, y - 16); g.fillText(BASE_NAME[u.side], foot.x, y - 16);
      }
      if (lock) { if (core) { g.fillStyle = 'rgba(10,17,32,0.72)'; g.beginPath(); g.rect(foot.x - 66, y + 13, 132, 19); g.fill(); } const low = core ? y + 22 : this.lidded(foot.x, y - 12) ? y + 20 : y - 12; // 위에 단추나 내 정보 칸이 있으면 띠 밑에 적는다. 거기도 가리면 반만 보이게 두지 않고 적지 않는다
        if (core || low < y || !this.lidded(foot.x, low)) { if (!core && low > y) { g.fillStyle = 'rgba(10,17,32,0.72)'; g.fillRect(foot.x - 62, y + 11, 124, 18); } this.letters.put(g, '앞 포탑부터 부수세요', small(600, core ? 13 : 12, core ? '#f3eee0' : '#d6d0c0'), this.vp.dpr, foot.x, low); } }
      return;
    }
    const risen = isRisen(this.a.info.get(u.uid)), w = risen ? 130 : u.defId === 'grt_titan' ? 88 : k === 'beast' ? (u.radius > 30 ? 130 : 56) : k === 'siege' ? 44 : 32;
    if (k === 'plant') this.plantTag(u, foot.x, topY);
    else { const th = this.a.info.get(u.uid)?.thrall; if (th) this.tag(`숙주 ${Math.max(0, th.until - this.a.b.time).toFixed(0)}초`, foot.x, topY, '#ffb3dc'); else if (risen) this.tag(u.side === 'player' ? '우리 편 거수' : '적의 거수', foot.x, topY, u.side === 'player' ? '#bfe4ff' : '#ffc9b8'); }
    // 괴수: 이름과, 잡으면 무엇을 얻는지 (한 무리에 하나만 적는다)
    const info = this.a.info.get(u.uid), named = k === 'beast' && info?.camp !== undefined && !this.a.b.units.some((o) => o.hp > 0 && o.uid < u.uid && this.a.info.get(o.uid)?.camp === info.camp) ? BEASTS[CAMPS[info.camp].kind] : null;
    const A = small(600, 14, '#f1e3b4'), B = small(500, 13, '#d6d0c0'), dpr = this.vp.dpr, gain = !named ? '' : named === BEASTS.giant && willRise(this.a) ? '잡으면 우리 편으로 일어나 적 포탑으로 갑니다' : `잡으면 ${named.lasts}초 동안 ${named.buff}`; let bx = foot.x, by = topY, tx = bx; // bx 는 체력 띠, tx 는 글의 가운데
    if (k === 'beast') {
      const out = Math.max(-foot.x, foot.x - W, 0) / 40; if (out >= 1) return; g.save(); g.globalAlpha = 1 - out; // 화면 밖으로 나간 괴수의 글은 잘리는 대신 옅어지며 사라진다
      const half = Math.max(w / 2 + 1, named ? this.letters.width(gain, B, dpr) / 2 + 2 : 0), box = (): Box => ({ x0: Math.min(tx - half, bx - w / 2 - 1), x1: Math.max(tx + half, bx + w / 2 + 1), y0: by - (named ? 40 : 7), y1: by });
      if (named) { const o = inView(box(), W, H); tx += o.dx; by += o.dy; const m = Math.max(0, half - w / 2 - 4); bx = Math.max(tx - m, Math.min(tx + m, bx)); }
      const o = shy(box(), this.card, H * 0.6); tx += o.dx; bx += o.dx; by += o.dy;
    }
    g.fillStyle = 'rgba(10,17,32,0.75)'; g.fillRect(bx - w / 2 - 1, by - 7, w + 2, 6);
    this.fill(u, bx - w / 2, by - 6, w, 4, r, color);
    if (u.side === 'enemy') { const H0 = this.a.heroes[0], me = bodyOf(this.a, H0); if (me && me.hp > 0 && dist(me.pos, u.pos) < me.stats.attackRange + me.radius + u.radius + FINISH.near && finishing(this.a, H0, me, u)) { g.strokeStyle = '#ffe08a'; g.lineWidth = 2.5; g.strokeRect(bx - w / 2 - 2.5, by - 8.5, w + 5, 9); } } // 막타감: 금빛 테
    if (named) {
      const base = g.globalAlpha; let seat: { name: number; gain: number } | undefined = this.fade.get(u.uid); if (!seat) this.fade.set(u.uid, seat = { name: 1, gain: 1 });
      // 밝은 땅과 곁에 선 짝의 체력 띠 위에서도 읽히게 옅은 바탕을 깐다
      const many = CAMPS[info!.camp!] && BEASTS[CAMPS[info!.camp!].kind].n > 1 ? 7 : 0, wide = Math.max(this.letters.width(named.name, A, dpr), this.letters.width(gain, B, dpr)) / 2 + 6;
      g.globalAlpha = base * Math.min(seat.name, seat.gain); g.fillStyle = 'rgba(10,17,32,0.5)'; g.beginPath(); g.rect(tx - wide, by - 38 - many, wide * 2, 35); g.fill(); g.globalAlpha = base;
      let clear = true; // 이름이 가리면 설명도 함께 물러난다 (누구 이야기인지 모르게 되지 않게)
      for (const [key, t, L, y] of [['name', named.name, A, by - 28 - many], ['gain', gain, B, by - 12 - many]] as const) {
        const q = this.letters.width(t, L, dpr) / 2, free = clear = clear && !this.boxes.some((o) => o !== this.card && tx + q > o.x0 && tx - q < o.x1 && y + 8 > o.y0 && y - 8 < o.y1); // 영웅과 포탑의 이름표, 위쪽 알림 줄 밑에 깔리는 줄은 옅어지며 물러난다
        seat[key] = Math.max(0, Math.min(1, seat[key] + (free ? 0.08 : -0.16))); if (seat[key] <= 0) continue;
        g.globalAlpha = base * seat[key]; this.letters.put(g, t, L, dpr, tx, y); if (free) this.notes.push({ x0: tx - q, x1: tx + q, y0: y - 9, y1: y + 9 });
      }
      g.globalAlpha = base; this.notes.push({ x0: bx - w / 2, x1: bx + w / 2, y0: by - 8, y1: by });
    }
    if (k === 'beast') g.restore();
  }

  /** 조준 놓기: 거의 안 끌었으면 알아서, 끌었으면 그 자리로 */
  release(): void {
    const m = this.aim; this.aim = null;
    if (!m || m.cancel) return;
    this.fire(m);
  }
}
