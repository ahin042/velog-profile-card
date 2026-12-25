import { afterEach, describe, expect, test, vi } from 'vitest';
import { fetchProfile, parseUsername, VelogError } from '../src/velog.js';

const user = {
  username: 'tester',
  profile: { display_name: '테스터', short_bio: '소개', thumbnail: null },
  followers_count: 18,
  followings_count: 25,
};
const userTags = { posts_count: 42, tags: [{ name: 'Java', posts_count: 9 }] };

function mockVelog(body: unknown, status = 200) {
  const fetchMock = vi.fn<typeof fetch>(async () => Response.json(body, { status }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

describe('parseUsername', () => {
  test.each([
    ['velopert', 'velopert'],
    ['@velopert', 'velopert'],
    [' Velopert ', 'velopert'],
    ['a_b-1', 'a_b-1'],
  ])('%j → %j', (input, expected) => {
    expect(parseUsername(input)).toBe(expected);
  });

  test.each(['', '@', '@@a', 'a b', 'a/b', '한글', '<script>', 'a'.repeat(33)])(
    '%j는 거부한다',
    (input) => {
      expect(parseUsername(input)).toBeNull();
    },
  );
});

describe('fetchProfile', () => {
  test('카드에 쓰는 모양으로 바꿔 돌려준다', async () => {
    const fetchMock = mockVelog({ data: { user, userTags } });

    expect(await fetchProfile('tester')).toEqual({
      username: 'tester',
      displayName: '테스터',
      bio: '소개',
      thumbnail: null,
      posts: 42,
      followers: 18,
      followings: 25,
      tags: [{ name: 'Java', count: 9 }],
    });
    const request = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(request.variables).toEqual({ username: 'tester' });
  });

  test('이름이나 글이 없는 태그는 뺀다', async () => {
    const tags = [
      { name: null, posts_count: 3 },
      { name: '빈 태그', posts_count: 0 },
      { name: 'Git', posts_count: 1 },
    ];
    mockVelog({ data: { user, userTags: { posts_count: 1, tags } } });

    expect((await fetchProfile('tester'))?.tags).toEqual([{ name: 'Git', count: 1 }]);
  });

  test('없는 아이디면 null을 돌려준다', async () => {
    // 실제 벨로그 응답과 같은 모양
    mockVelog(
      { errors: [{ message: 'Not found User', path: ['userTags'], extensions: { name: 'not found' } }] },
      404,
    );
    expect(await fetchProfile('nobody')).toBeNull();
  });

  test('벨로그가 다른 오류를 주면 VelogError를 던진다', async () => {
    mockVelog({ errors: [{ message: 'BAD_REQUEST', extensions: { name: 'bad request' } }] }, 400);
    await expect(fetchProfile('tester')).rejects.toThrow(VelogError);
  });

  test('일부 정보가 빠지면 임의로 채우지 않고 VelogError를 던진다', async () => {
    mockVelog({ data: { user, userTags: null } });
    await expect(fetchProfile('tester')).rejects.toThrow(VelogError);
  });

  test('JSON이 아닌 응답이면 VelogError를 던진다', async () => {
    vi.stubGlobal('fetch', async () => new Response('<html>502</html>', { status: 502 }));
    await expect(fetchProfile('tester')).rejects.toThrow(VelogError);
  });

  test('연결하지 못하면 VelogError를 던진다', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('fetch failed');
    });
    await expect(fetchProfile('tester')).rejects.toThrow(VelogError);
  });
});
