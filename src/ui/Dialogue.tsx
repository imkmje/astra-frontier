/**
 * 짧은 대화 (1.3.0): 출격 전(브리핑)·승리 후(결과)에 몇 줄씩.
 * 말하는 사람이 부관 인물이면 그 초상과 색을 쓰고, 그 밖(관제 등)은 회색 기본 초상.
 */
import { deputyOptions } from '../data/registry';
import type { DialogueLine } from '../engine/types';
import { NPC_PORTRAIT, Portrait } from './Portrait';

const who = (name: string) => {
  const d = deputyOptions.find((x) => x.name === name);
  return d ? { id: d.id, color: d.themeColor } : NPC_PORTRAIT[name] ?? { id: `npc-${name}`, color: '#b1b0ab' };
};

export function Dialogue({ lines, compact = false }: { lines: DialogueLine[]; compact?: boolean }) {
  return (
    <div style={{ display: 'grid', gap: compact ? 6 : 8 }}>
      {lines.map((l, i) => {
        const w = who(l.who);
        return (
          <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
            <Portrait id={w.id} color={w.color} size={compact ? 30 : 36} />
            <p style={{ margin: 0, fontSize: compact ? 14 : 15, lineHeight: 1.55 }}>
              <b style={{ color: w.color, marginRight: 8 }}>{l.who}</b>{l.text}
            </p>
          </div>
        );
      })}
    </div>
  );
}
