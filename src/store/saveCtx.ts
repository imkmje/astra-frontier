/** 세이브를 읽고 맞출 때 필요한 목록 (본편과 외전 아레나가 함께 쓴다) */
import { DEEP_RESEARCH } from '../data/deepResearch';
import { commanders, deputyOptions, progression, researchNodes } from '../data/registry';

const commanderIds = commanders.map((c) => c.id);
export const saveCtx = {
  commanderIds,
  researchNodeIds: [...researchNodes.map((r) => r.id), ...DEEP_RESEARCH.map((d) => d.id)],
  extraDeputyIds: deputyOptions.map((d) => d.id).filter((id) => !commanderIds.includes(id)),
  mainCommanderId: commanderIds[0] ?? '',
  deputyId: deputyOptions.find((d) => d.id !== commanderIds[0])?.id ?? '',
  maxLevel: progression.maxCommanderLevel,
  expTable: progression.expToReachLevel,
};
