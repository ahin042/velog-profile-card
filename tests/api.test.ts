import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { GET } from '../api/card.js';

const PNG = Buffer.from('\x89PNG\r\n\x1a\n', 'latin1');
const PHOTO_URL = 'https://velog.velcdn.com/photo.png';

type Reply = () => Response | Promise<Response>;

const profileReply =
  (thumbnail: string | null = PHOTO_URL): Reply =>
  () =>
    Response.json({
      data: {
        user: {
          username: 'tester',
          profile: { display_name: '테스터', short_bio: '소개', thumbnail },
          followers_count: 18,
          followings_count: 25,
        },
        userTags: {
          posts_count: 42,
          tags: [
            { name: 'Git', posts_count: 3 },
            { name: 'Java', posts_count: 9 },
          ],
        },
      },
    });
const notFoundReply: Reply = () =>
  Response.json({ errors: [{ extensions: { name: 'not found' } }] }, { status: 404 });
const outageReply: Reply = () => Promise.reject(new TypeError('fetch failed'));
const photoReply: Reply = () => new Response(PNG);

function mockVelog(api: Reply, photo: Reply = photoReply) {
  const fetchMock = vi.fn(async (input: string | URL) =>
    String(input).includes('/graphql') ? api() : photo(),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

async function getCard(query: string) {
  const response = await GET(new Request(`https://example.com/api/card?${query}`));
  return {
    status: response.status,
    type: response.headers.get('content-type'),
    cache: response.headers.get('cache-control'),
    svg: await response.text(),
  };
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('정상 카드', () => {
  test('SVG로 돌려주고 4시간 캐시한다', async () => {
    mockVelog(profileReply());
    const card = await getCard('name=@tester');

    expect(card.status).toBe(200);
    expect(card.type).toBe('image/svg+xml; charset=utf-8');
    expect(card.cache).toContain('s-maxage=14400');
    expect(card.cache).toContain('stale-while-revalidate=');
    expect(card.cache).toContain('stale-if-error=');
    expect(card.svg).toContain('테스터');
    expect(card.svg).toContain(`data:image/png;base64,${PNG.toString('base64')}`);
  });

  test('theme과 tags 옵션을 적용한다', async () => {
    mockVelog(profileReply());
    const { svg } = await getCard('name=tester&theme=black&tags=1');

    expect(svg).toContain('fill="#000000"');
    expect(svg).toContain('#Java');
    expect(svg).not.toContain('#Git');
    expect(svg).toContain('>+1<');
  });

  test.each(['0', '6', '-1', '2.5', 'abc', ''])('tags=%s는 기본값 5로 본다', async (tags) => {
    mockVelog(profileReply());
    expect((await getCard(`name=tester&tags=${tags}`)).svg).toContain('#Git');
  });

  test('사진을 못 받으면 기본 그림으로 보여주고 짧게 캐시한다', async () => {
    mockVelog(profileReply(), outageReply);
    const card = await getCard('name=tester');

    expect(card.svg).toContain('<ellipse');
    expect(card.cache).toContain('s-maxage=60');
  });

  test('원래 사진이 없는 사용자는 4시간 캐시한다', async () => {
    mockVelog(profileReply(null));
    expect((await getCard('name=tester')).cache).toContain('s-maxage=14400');
  });
});

describe('안내 카드', () => {
  test.each(['', 'name=', 'name=%3Cscript%3E'])(
    '아이디가 없거나 형식이 틀리면 벨로그에 묻지 않는다: %j',
    async (query) => {
      const fetchMock = mockVelog(profileReply());
      const card = await getCard(query);

      expect(card).toMatchObject({ status: 200, type: 'image/svg+xml; charset=utf-8' });
      expect(card.cache).toContain('s-maxage=60');
      expect(card.svg).toContain('벨로그 아이디를 확인해 주세요');
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  test('없는 아이디면 안내하고 짧게 캐시한다', async () => {
    mockVelog(notFoundReply);
    const card = await getCard('name=nobody');

    expect(card.status).toBe(200);
    expect(card.cache).toContain('s-maxage=60');
    expect(card.svg).toContain('@nobody 계정을 찾을 수 없어요');
  });

  test('벨로그 장애이고 이전 카드가 없으면 안내하고 짧게 캐시한다', async () => {
    mockVelog(outageReply);
    const card = await getCard('name=first-visit');

    expect(card.status).toBe(200);
    expect(card.cache).toContain('s-maxage=5');
    expect(card.svg).toContain('벨로그에 연결하지 못했어요');
  });
});

test('벨로그 장애 때 이전에 조회한 적이 있으면 그 카드를 보여주고 짧게 캐시한다', async () => {
  mockVelog(profileReply());
  await getCard('name=returning');
  mockVelog(outageReply);
  const card = await getCard('name=returning&theme=black');

  expect(card.svg).toContain('테스터');
  expect(card.svg).toContain('fill="#000000"');
  expect(card.cache).toContain('s-maxage=60');
});

test('벨로그가 느리면 먼저 안내하고, 뒤에서 조회를 마쳐 다음 요청에 카드를 보여준다', async () => {
  vi.useFakeTimers();
  try {
    mockVelog(
      () => new Promise((resolve) => setTimeout(() => resolve(profileReply()() as Response), 6_000)),
    );
    const first = getCard('name=slow-user');
    await vi.advanceTimersByTimeAsync(2_500);
    expect((await first).svg).toContain('벨로그에 연결하지 못했어요');

    await vi.advanceTimersByTimeAsync(4_000);
    mockVelog(outageReply);
    expect((await getCard('name=slow-user')).svg).toContain('테스터');
  } finally {
    vi.useRealTimers();
  }
});
