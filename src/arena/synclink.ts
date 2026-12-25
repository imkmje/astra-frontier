/** 아레나에서 기기 연동을 켜고 끈다. 본편의 설정(src/ui/SyncPanel.tsx)과 같은 자리에 적으므로 한쪽에서 켜면 다른 쪽에서도 켜져 있다 */
import { SyncError, connect, saveSyncConfig } from '../store/cloudSync';
import { saveCtx } from '../store/saveCtx';
import { loadSave } from '../store/saveManager';
import { syncArena } from './record';
import { noteSync } from './syncnote';

/** 토큰으로 연결하고 한 번 맞춘다. 연결하지 못했으면 그 까닭을, 연결했으면 null 을 돌려준다 (맞추다 실패한 까닭은 syncLook 이 안다). 토큰은 어디에도 찍지 않는다 */
export async function linkSync(text: string): Promise<string | null> {
  const token = text.trim();
  if (!token) return '토큰을 붙여 넣어 주세요.';
  if (!/^[\x21-\x7e]+$/.test(token)) return '토큰에 들어갈 수 없는 글자가 섞여 있습니다. github_pat_ 으로 시작하는 글자만 붙여 넣어 주세요.';
  const r = loadSave(saveCtx);
  if (r.status === 'unavailable' || r.status === 'newerVersion' || r.status === 'corrupt') return '이 기기의 저장을 읽지 못해 연결하지 않았습니다.';
  try { saveSyncConfig(await connect(token, r.save)); } catch (e) { return e instanceof SyncError ? e.message : '연결하지 못했습니다.'; }
  noteSync(null); await syncArena();
  return null;
}
/** 이 기기의 연결만 끊는다. 전적과 진행은 이 기기에도, 저장해 둔 곳에도 그대로 남는다 */
export function unlinkSync(): void { saveSyncConfig(null); noteSync(null); }
