import { waitUntil } from '@vercel/functions';
import { loadBackup, saveBackup } from '../src/backup.js';
import { renderCard, renderNotice } from '../src/card.js';
import { getTheme } from '../src/themes.js';
import { fetchProfile, fetchThumbnail, parseUsername, VelogError } from '../src/velog.js';
import type { VelogProfile } from '../src/velog.js';

const MAX_TAGS = 5;

// GitHub은 이미지를 약 4초까지만 기다립니다. 사진을 받을 1초를 남기고 그 전에 응답합니다.
const PROFILE_DEADLINE_MS = 2_500;

// s-maxage 동안은 그대로 보여주고, 그 뒤에는 이전 카드를 먼저 보여주면서 새로 조회합니다.
// 함수가 500번대 오류로 끝나면 stale-if-error 동안 이전 카드를 계속 보여줍니다.
const STALE = 'stale-while-revalidate=86400, stale-if-error=604800';
const CACHE_OK = `public, max-age=0, s-maxage=14400, ${STALE}`;
const CACHE_ERROR = 'public, max-age=0, s-maxage=60';
// 조회가 늦어진 경우에는 곧 준비되므로 새로고침하면 바로 나오게 더 짧게 캐시합니다.
const CACHE_RETRY = 'public, max-age=0, s-maxage=5';

export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams;
  const theme = getTheme(params.get('theme'));
  const tagLimit = parseTagLimit(params.get('tags'));

  const username = parseUsername(params.get('name') ?? '');
  if (!username) {
    return svgResponse(
      renderNotice(
        '벨로그 아이디를 확인해 주세요',
        '주소의 name에 벨로그 아이디를 넣어 주세요. 예: ?name=velog',
        theme,
      ),
      CACHE_ERROR,
    );
  }

  // 응답을 먼저 보내더라도 조회는 끝까지 마치고 보관해, 다음 요청에서 쓸 수 있게 합니다.
  const lookup = fetchProfile(username);
  waitUntil(
    lookup.then(
      (found) => (found ? saveBackup(username, found) : undefined),
      () => undefined,
    ),
  );

  let profile: VelogProfile | null;
  let isFresh = true;
  try {
    profile = await withDeadline(lookup, PROFILE_DEADLINE_MS);
  } catch (error) {
    console.error(error);
    isFresh = false;
    profile = await loadBackup(username);
    if (!profile) {
      return svgResponse(
        renderNotice('벨로그에 연결하지 못했어요', '잠시 후 새로고침해 주세요.', theme),
        CACHE_RETRY,
      );
    }
  }

  if (!profile) {
    return svgResponse(
      renderNotice(
        `@${username} 계정을 찾을 수 없어요`,
        '벨로그 아이디가 맞는지 확인해 주세요.',
        theme,
      ),
      CACHE_ERROR,
    );
  }

  const photo = profile.thumbnail ? await fetchThumbnail(profile.thumbnail) : null;
  // 사진을 못 받았으면 기본 그림이 오래 남지 않도록 짧게 캐시합니다.
  const isComplete = isFresh && (photo !== null || !profile.thumbnail);
  return svgResponse(
    renderCard(profile, { theme, photo, tagLimit }),
    isComplete ? CACHE_OK : CACHE_ERROR,
  );
}

async function withDeadline<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new VelogError('벨로그 응답이 늦어지고 있습니다.')), ms);
  });
  try {
    return await Promise.race([promise, deadline]);
  } finally {
    clearTimeout(timer);
  }
}

function parseTagLimit(input: string | null): number {
  return input && /^[1-5]$/.test(input) ? Number(input) : MAX_TAGS;
}

// 안내 카드도 상태 코드는 200입니다. GitHub은 200이 아닌 응답의 이미지를 보여주지 않습니다.
function svgResponse(svg: string, cacheControl: string): Response {
  return new Response(svg, {
    headers: {
      'content-type': 'image/svg+xml; charset=utf-8',
      'cache-control': cacheControl,
      // SVG 주소를 직접 열어도 스크립트나 외부 파일이 실행되지 않게 합니다.
      'content-security-policy': "default-src 'none'; img-src data:",
      'x-content-type-options': 'nosniff',
    },
  });
}
