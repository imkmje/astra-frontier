/**
 * 위키 데이터 뽑기: 게임 데이터(레지스트리·기원·장·도전 과제·업데이트 기록)를 위키용 JSON 하나로 묶는다.
 * scripts/wiki/build.mjs 가 vite 로 이 파일을 불러 쓴다 (import.meta.glob 때문에 vite 를 거친다).
 */
import { skillFacts } from '../../src/ui/cardFacts';
import { ultPowerNote } from '../../src/engine/ultPower';
import { commanders, missions, enemyUnits, deputyOnly } from '../../src/data/registry';
import { ORIGINS, ORIGIN_NAME, originOf } from '../../src/data/origins';
import { CHAPTERS, chapterOf } from '../../src/data/chapters';
import { ACHIEVEMENTS } from '../../src/data/achievements';
import { changelog } from '../../src/data/changelog';
import { CODEX } from '../../src/data/lore/codex';
import { COMMANDER_STORIES } from '../../src/data/lore/commanderStories';
import HISTORY from './history/manifest.json';
import { chapterPlot, missionStory, story } from './story';
import type { SkillDef, UnitDef, RelicKind } from '../../src/engine/types';
import { pairsWith } from '../../src/data/pairs';
import { RELICS } from '../../src/engine/relics';
import { FIELD_TEXT, fieldNotes } from '../../src/engine/fieldWorks';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/** 자동 대전 결과 (scripts/sim/matrix.mjs 가 만든 sim.json). 없으면 위키에서 그 칸을 뺀다. */
interface SimData {
  battles: number; version: string; date: string;
  deputies: Record<string, { dep: string; n: number; win: number; score: number }[]>;
  factions: Record<string, Record<string, { n: number; win: number; score: number }>>;
}
const simPath = resolve(process.cwd(), 'scripts/wiki/sim.json');
const SIM: SimData | null = existsSync(simPath) ? JSON.parse(readFileSync(simPath, 'utf8')) : null;
const nameOf = (id: string) => commanders.find((c) => c.id === id)?.name ?? deputyOnly.find((d) => d.id === id)?.name ?? id;
function simOf(id: string) {
  if (!SIM?.deputies[id]) return null;
  const deps = SIM.deputies[id].slice(0, 3).map((d) => ({ id: d.dep, name: nameOf(d.dep), deputyOnly: deputyOnly.some((x) => x.id === d.dep), win: d.win, score: d.score, n: d.n }));
  const fs = Object.entries(SIM.factions[id] ?? {}).map(([f, v]) => ({ id: f, name: FACTIONS.find((x) => x.id === f)?.name ?? f, ...v }))
    .sort((a, b) => b.score - a.score);
  return { deputies: deps, factions: fs };
}

const skill = (s: SkillDef) => ({ name: s.name, desc: s.description, num: skillFacts(s).map(([k, v]) => `${k} ${v}`).join(', '), cd: s.cooldown, ether: s.etherCost, lv: s.unlockLevel });
const unit = (u: UnitDef) => ({
  id: u.id, name: u.name, desc: u.description, tags: u.tags, lv: u.unlockLevel,
  alloy: u.cost.alloy, ether: u.cost.ether,
  hp: u.stats.maxHp, shield: u.stats.maxShield ?? 0, armor: u.stats.armor, dmg: u.stats.attackDamage,
  cd: u.stats.attackCooldown, range: u.stats.attackRange, speed: u.stats.moveSpeed,
});

/** 업데이트 기록에서 이름이 처음 나온 버전 (오래된 것부터 훑는다) */
const firstSeen = (name: string) => {
  for (let i = changelog.length - 1; i >= 0; i--) {
    const e = changelog[i];
    if (e.title.includes(name) || e.changes.some((c) => c.text.includes(name))) return { v: e.version, date: e.date, title: e.title };
  }
  return null;
};

/** 적 세력: 파일 단위가 아니라 id 묶음으로 나눈다 (레지스트리는 합쳐서 준다) */
const FACTIONS = [
  { id: 'hostiles', name: '잔해 군단', chapter: 1, blurb: '붕괴한 개척 기지의 자동화 병기가 폭주해 만들어진 적 세력. 선봉대는 방패 병기를 앞세워 걷는다.' },
  { id: 'hive', name: '결정 군체', chapter: 2, blurb: '결정 황무지에 사는 생체 군락. 기계가 아니라 자라는 적이다. 수가 많고, 하늘을 나는 개체가 있으며, 우두머리가 싸우는 중에도 새끼를 낳는다.' },
  { id: 'sentinel', name: '파수대', chapter: 3, blurb: '잿빛 고원 아래 잠들어 있던 고대 수호 기계. 흑요석 결정 몸체에 불씨 빛 핵을 지녔다. 모두 보호막을 두르고 다시 채운다.' },
  { id: 'hunger', name: '허기 무리', chapter: 4, blurb: '성소 문 너머 얼어붙은 바다 밑에서 올라온 생물. 때린 만큼 제 체력을 채우므로 오래 붙어 싸울수록 죽지 않는다.' },
  { id: 'cradle', name: '요람 수호기', chapter: 6, blurb: '이 행성에 처음 내린 개척선 「요람호」의 관리 지능 「요람」이 부리는 정비 기계들. 우리 기지를 침입자로 보고 병력보다 기지를 먼저 노린다.' },
  { id: 'coldsun', name: '식은 해', chapter: 19, blurb: '꺼진 해에서 떨어져 나온 껍질과 불똥. 미워서 덤비는 것이 아니라 추워서 빛에 달려든다. 불똥이 떼로 몰려들고, 껍데기는 두 주먹을 모아 내리친다.' },
  { id: 'hollow', name: '빈 갑옷', chapter: 18, blurb: '태양족의 고향 거울 도시에 남은 의장대의 갑옷. 입은 이는 떠났고 순찰하라는 명령만 남아 걷는다. 방패병이 앞을 막고 궁수가 뒤에서 쏘며 기병이 옆으로 돈다.' },
  { id: 'agwi', name: '아귀', chapter: 7, blurb: '하늘문 너머의 굶주림. 몸 전체는 건너오지 못하고 손과 목소리만 문틈으로 넘어온다. 허기 무리의 어버이라 흡혈과 냉기를 함께 쓴다.' },
];
const enemyFiles = import.meta.glob<{ default: UnitDef[] }>('../../src/data/enemies/*.ts', { eager: true });
const factionOf: Record<string, string> = {};
for (const [path, mod] of Object.entries(enemyFiles)) {
  const key = path.split('/').pop()!.replace('.ts', '');
  for (const u of mod.default) factionOf[u.id] = key === 'vanguard' ? 'hostiles' : key;
}

export function extract() {
  return {
    version: changelog[0].version,
    date: changelog[0].date,
    stories: COMMANDER_STORIES,
    codex: CODEX.map((e) => ({ kind: e.kind, title: e.title, body: e.body,
      unlock: e.unlock === 'start' ? null : missions.find((m) => m.id === e.unlock)?.name ?? e.unlock })),
    history: [...HISTORY].reverse().map((h) => {
      const c = changelog.find((e) => e.version === h.version);
      return { ...h, title: c?.title ?? '', date: c?.date ?? '' };
    }),
    origins: Object.values(ORIGINS).map((o) => ({
      id: o!.id, name: ORIGIN_NAME[o!.id], blurb: o!.blurb, trait: o!.trait,
      commanders: commanders.filter((c) => originOf(c) === o!.id).map((c) => c.id),
    })),
    commanders: commanders.map((c) => ({
      id: c.id, name: c.name, title: c.title, origin: ORIGIN_NAME[originOf(c)], originId: originOf(c),
      desc: c.description, color: c.themeColor,
      passive: { name: c.passive.name, desc: c.passive.description },
      doctrines: (c.doctrines ?? []).map((d) => ({ name: d.name, desc: d.description, lv: d.unlockLevel })),
      skills: c.skills.map(skill),
      mechanic: c.mechanic ? { name: c.mechanic.name, desc: (c.mechanic as { description?: string }).description ?? '' } : null,
      ultimate: c.ultimate ? { name: c.ultimate.name, desc: `${c.ultimate.description} ${ultPowerNote(c.ultimate, 12)}` } : null,
      hero: c.hero ? { call: c.hero.callName ?? '거신', unit: unit(c.hero.unit), respawn: c.hero.respawnSec, rankKills: c.hero.rankKills,
        evolve: (c.hero.evolve ?? []).map((e) => ({ tier: e.atTier, name: e.name, description: e.description })),
        lines: c.hero.lines ? { tier: c.hero.lines.tier ?? [], boss: Object.entries(c.hero.lines.boss).map(([id, t]) => ({ boss: id === 'default' ? '그 밖의 보스' : enemyUnits.find((u) => u.id === id)?.name ?? id, text: t })) } : null } : null,
      units: c.units.map(unit),
      deputy: { passive: { name: c.deputy.passive.name, desc: c.deputy.passive.description }, skill: skill(c.deputy.skill) },
      upgrades: (c.battleUpgrades ?? []).map((u) => ({ name: u.name, desc: u.description })),
      first: firstSeen(c.name),
      sim: simOf(c.id),
      pairs: pairsWith(c.id).map((p) => {
        const other = p.a === c.id ? p.b : p.a;
        return { other, otherName: nameOf(other), kind: p.kind, bond: p.bond, trait: { name: p.trait.name, desc: p.trait.description },
          line: p.lines[p.a === c.id ? 0 : 1], otherLine: p.lines[p.a === c.id ? 1 : 0] };
      }),
    })),
    sim: SIM ? { battles: SIM.battles, version: SIM.version, date: SIM.date } : null,
    relics: (Object.entries(RELICS) as [RelicKind, (typeof RELICS)[RelicKind]][]).map(([kind, r]) => ({
      kind, name: r.name, desc: r.desc,
      missions: missions.filter((m) => m.map.points.some((p) => p.relic === kind)).map((m) => m.name),
    })),
    fields: Object.values(FIELD_TEXT).map((f) => ({ ...f, missions: missions.filter((m) => fieldNotes(m).some((n) => n.name === f.name)).map((m) => m.name) })),
    deputies: deputyOnly.map((d) => ({
      id: d.id, name: d.name, title: d.title, color: d.themeColor,
      passive: { name: d.passive.name, desc: d.passive.description }, skill: skill(d.skill), first: firstSeen(d.name),
    })),
    factions: FACTIONS.map((f) => ({
      ...f,
      units: enemyUnits.filter((u) => factionOf[u.id] === f.id).map((u) => ({ ...unit(u), boss: u.tags.includes('boss') })),
    })),
    chapters: Object.entries(CHAPTERS).map(([n, ch]) => ({
      n: Number(n), name: ch.name, blurb: ch.blurb, plot: chapterPlot(Number(n)),
      missions: missions.filter((m) => chapterOf(m) === Number(n)).map((m) => ({
        id: m.id, name: m.name, briefing: m.briefing, notes: m.notes ?? [], lv: m.recommendedLevel,
        objectives: m.objectives.map((o) => o.label), time: m.timeLimit ?? null, story: missionStory(m),
      })),
    })),
    story: story(),
    others: missions.filter((m) => !CHAPTERS[chapterOf(m)]).map((m) => ({
      id: m.id, name: m.name, briefing: m.briefing, notes: m.notes ?? [], lv: m.recommendedLevel, objectives: m.objectives.map((o) => o.label),
      endless: m.mode === 'endless',
    })),
    achievements: ACHIEVEMENTS.map((a) => ({ id: a.id, name: a.name, desc: a.description })),
    changelog,
  };
}
