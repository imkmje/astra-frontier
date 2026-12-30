/**
 * 영웅마다 하나씩만 쥐는 자리표. 되살아난 영웅은 번호(uid)도 몸도 새로 나므로, 번호로만 적어 두면 쓰러질 때마다 옛 몸이 통째로 남는다.
 * 같은 영웅의 새 것이 오면 옛것을 놓는다.
 */
export class Seats<T> {
  private at = new Map<number, T>(); private who = new Map<number, number>();
  /** hero: 영웅의 번호(HeroSt.id) · uid: 지금 몸의 번호 */
  set(hero: number, uid: number, v: T): void { const was = this.who.get(hero); if (was !== undefined && was !== uid) this.at.delete(was); this.who.set(hero, uid); this.at.set(uid, v); }
  get(uid: number): T | undefined { return this.at.get(uid); }
  has(uid: number): boolean { return this.at.has(uid); }
  delete(uid: number): void { this.at.delete(uid); }
  get size(): number { return this.at.size; }
  clear(): void { this.at.clear(); this.who.clear(); }
}
