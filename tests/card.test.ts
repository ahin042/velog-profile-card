import { expect, test } from 'vitest';
import { renderCard } from '../src/card.js';
import { getTheme } from '../src/themes.js';
import type { VelogProfile } from '../src/velog.js';

const PHOTO = 'data:image/png;base64,UEhPVE8=';

  function render(
  overrides: Partial<VelogProfile> = {},
  photo: string | null = null,
  tagLimit = 5,
) {
  const profile: VelogProfile = {
    username: 'tester',
    displayName: '사용자 이름',
    bio: '계정 소개 글',
    thumbnail: null,
    posts: 42,
    followers: 18,
    followings: 25,
    tags: [],
    ...overrides,
  };
  return renderCard(profile, { theme: getTheme(), photo, tagLimit });
}

test('이름, 아이디, 소개, 숫자를 보여준다', () => {
  const svg = render({ followers: 12345 });

  for (const text of ['사용자 이름', '@tester', '계정 소개 글', '42', '12,345', '25']) {
    expect(svg).toContain(`>${text}<`);
  }
});

test('사용자 글자의 특수문자를 변환한다', () => {
  const svg = render({ displayName: '<b>&"\'', bio: '</text><script>' });

  expect(svg).toContain('&lt;b&gt;&amp;&quot;&#39;');
  expect(svg).toContain('&lt;/text&gt;&lt;script&gt;');
  expect(svg).not.toContain('<script');
  expect(svg).not.toContain('<b>');
});

test('긴 이름, 아이디, 소개는 …로 자른다', () => {
  const svg = render({
    username: 'very-long-username-for-test',
    displayName: '아주 길고 긴 사용자 이름입니다',
    bio: '아주 길고 긴 소개 글입니다. '.repeat(5),
  });

  expect(svg.match(/…</g)).toHaveLength(3);
});

test('숫자가 커지면 이름 영역을 그만큼 줄인다', () => {
  const infoWidth = (svg: string) =>
    Number(/<clipPath id="info"><rect [^>]*?width="([\d.]+)"/.exec(svg)?.[1]);

  const big = infoWidth(render({ posts: 12345, followers: 1234567, followings: 12345 }));
  expect(infoWidth(render())).toBeCloseTo(264, 0);
  expect(big).toBeLessThan(200);
  expect(big).toBeGreaterThan(80);
});

test('사진이 있으면 사진을, 없으면 기본 사람 그림을 보여준다', () => {
  expect(render({}, PHOTO)).toContain(PHOTO);
  expect(render({}, PHOTO)).not.toContain('<ellipse');
  expect(render()).toContain('<ellipse');
});

test('이름이 비어 있으면 아이디로 대신한다', () => {
  expect(render({ displayName: ' ' })).toContain('>tester<');
});
