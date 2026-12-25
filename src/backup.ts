import { getCache } from '@vercel/functions';
import type { VelogProfile } from './velog.js';

// 마지막으로 조회에 성공한 프로필을 Vercel Runtime Cache에 잠시 보관합니다.
// 벨로그 장애 때 이전 카드를 다시 그리는 데만 쓰며, 언제든 사라질 수 있습니다.
// Vercel 밖에서는 메모리에 보관됩니다.
const TTL_SECONDS = 7 * 24 * 60 * 60;

const openCache = () => getCache({ namespace: 'velog-card' });

// 보관에 실패해도 카드는 보여줄 수 있으므로 오류를 넘기지 않습니다.
export async function saveBackup(username: string, profile: VelogProfile): Promise<void> {
  try {
    await openCache().set(username, profile, { ttl: TTL_SECONDS });
  } catch (error) {
    console.warn('프로필을 보관하지 못했습니다.', error);
  }
}

export async function loadBackup(username: string): Promise<VelogProfile | null> {
  try {
    return ((await openCache().get(username)) as VelogProfile | null | undefined) ?? null;
  } catch (error) {
    console.warn('보관한 프로필을 읽지 못했습니다.', error);
    return null;
  }
}
