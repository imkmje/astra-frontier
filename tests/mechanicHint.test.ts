/** 3.4.0 고유 장치 처음 써 보기 안내 */
import { describe, expect, it } from 'vitest';
import { commanders, missions } from '../src/data/registry';
import { startBot } from './bot';
import { mechanicHint } from '../src/ui/mechanicHint';
import { useMechanicAt, toggleSiege } from '../src/engine/mechanics';

const dep = (id: string) => commanders.find((c) => c.id !== id)!.id;
const start = (main: string) => startBot({ missionId: missions[0].id, main, deputy: dep(main) });

describe('3.4.0 고유 장치 안내', () => {
  it('셀린: 충전 중엔 모으는 법, 가득 차면 지금 누르라고, 쓰고 나면 끝', () => {
    const { s, ctx } = start('selin');
    expect(mechanicHint(s)).toMatchObject({ key: 'bio-charge', now: false });
    s.mechanic.charge = 1;
    expect(mechanicHint(s)).toMatchObject({ key: 'bio-ready', now: true });
    const mine = s.units.filter((u) => u.controller === 'player');
    expect(useMechanicAt(s, ctx, mine[0].pos).ok).toBe(true);
    expect(mechanicHint(s)).toBeNull();
  });

  it('아이언클레드: 공성 병종이 있으면 전개를 권하고, 전개하면 끝 (AI 아군의 전개는 세지 않는다)', () => {
    const { s } = start('ironclad');
    const h = mechanicHint(s)!;
    expect(h.key.startsWith('siege')).toBe(true);
    const cap = s.units.filter((u) => u.controller === 'player' && u.siegeState === 'mobile');
    toggleSiege(s, cap.map((u) => u.uid), 'allyAI');
    expect(mechanicHint(s)).not.toBeNull();
    if (h.key === 'siege-ready') { toggleSiege(s, cap.map((u) => u.uid)); expect(mechanicHint(s)).toBeNull(); }
  });

  it('장치가 있는 모든 사령관에게 안내 문구가 있다', () => {
    for (const c of commanders) {
      if (!c.mechanic) continue;
      const { s } = start(c.id);
      const h = mechanicHint(s);
      expect(h, c.id).not.toBeNull();
      expect(h!.text.length).toBeGreaterThan(20);
    }
  });
});
