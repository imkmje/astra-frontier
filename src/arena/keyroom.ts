/**
 * 글자판이 올라왔을 때 남는 자리. 아이폰은 글자판이 올라와도 화면 높이(innerHeight)와 css 의 높이가 그대로여서, 아래쪽 단추가 글자판 밑에 깔린다.
 * 실제로 보이는 자리는 visualViewport 만 알려 준다. 휴대폰을 가로로 든 때에만 셈한다 (태블릿은 글자판 위로 자리가 넉넉하다).
 */
import { useEffect, useState } from 'react';
import { isPhone } from './phone';

export interface Room { /** 보이는 자리의 위 끝 */ top: number; h: number }
/** 이만큼(px) 넘게 가려야 글자판으로 본다. 주소줄이 나타나는 것(70px 안팎)과 섞이지 않게 한다 */
export const RISE = 100;
export function keyRoom(full: number, vv: { height: number; offsetTop: number; scale: number }): Room | null {
  if (vv.scale > 1.05 || full - vv.height < RISE) return null; // 두 손가락으로 키운 것은 글자판이 아니다
  return { top: Math.round(Math.max(0, vv.offsetTop)), h: Math.round(vv.height) };
}
export function useKeyRoom(): Room | null {
  const [room, set] = useState<Room | null>(null);
  useEffect(() => {
    const vv = window.visualViewport; if (!vv) return;
    let was = false;
    const look = () => {
      const r = isPhone() ? keyRoom(window.innerHeight, vv) : null; set((o) => (o && r && o.top === r.top && o.h === r.h ? o : r));
      if (was && !r) window.scrollTo(0, 0); // 사파리가 입력 칸을 보이려고 밀어 올린 화면을 제자리로
      was = !!r;
    };
    look(); vv.addEventListener('resize', look); vv.addEventListener('scroll', look);
    return () => { vv.removeEventListener('resize', look); vv.removeEventListener('scroll', look); if (was) window.scrollTo(0, 0); };
  }, []);
  return room;
}
