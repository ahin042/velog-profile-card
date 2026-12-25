import { describe, expect, test } from 'vitest';
import { renderCard, sortTags } from '../src/card.js';
import { getTheme } from '../src/themes.js';
import type { VelogTag } from '../src/velog.js';

// 카드를 그린 뒤 높이와 태그 줄의 글자만 꺼냅니다.
function renderTags(tags: VelogTag[], tagLimit = 5) {
  const svg = renderCard(
    {
      username: 'tester',
      displayName: '테스터',
      bio: '',
      thumbnail: null,
      posts: 0,
      followers: 0,
      followings: 0,
      tags,
    },
    { theme: getTheme(), photo: null, tagLimit },
  );
  const line = /clip-path="url\(#tags\)">(.*?)<\/text>/.exec(svg)?.[1];
  return {
    height: Number(/height="(\d+)"/.exec(svg)?.[1]),
    items: line?.replace(/<tspan dx="16"[^>]*>/g, '|').replace(/<[^>]+>/g, '').split('|'),
  };
}

const makeTags = (count: number, name = 'T') =>
  Array.from({ length: count }, (_, i) => ({ name: `${name}${i + 1}`, count: 100 - i }));

describe('sortTags', () => {
  test('글이 많은 순서로, 같으면 이름순으로 정렬한다', () => {
    const tags = [
      { name: '회고', count: 5 },
      { name: 'Git', count: 3 },
      { name: '개발', count: 5 },
      { name: 'Spring', count: 12 },
      { name: 'CSS', count: 3 },
    ];
    expect(sortTags(tags).map(({ name }) => name)).toEqual(['Spring', '개발', '회고', 'CSS', 'Git']);
  });

  test('받은 목록은 바꾸지 않고, 보이는 글자가 없는 태그는 뺀다', () => {
    const tags = [{ name: ' ', count: 9 }, { name: 'A', count: 1 }, { name: 'B', count: 2 }];
    expect(sortTags(tags)).toEqual([{ name: 'B', count: 2 }, { name: 'A', count: 1 }]);
    expect(tags[0]?.name).toBe(' ');
  });
});

describe('태그 상자', () => {
  test('5개를 보여주고 나머지는 개수로 표시한다', () => {
    const { height, items } = renderTags(makeTags(13));
    expect(height).toBe(194);
    expect(items).toEqual(['#T1 100', '#T2 99', '#T3 98', '#T4 97', '#T5 96', '+8']);
  });

  test('보여줄 태그 수를 줄일 수 있다', () => {
    expect(renderTags(makeTags(4), 2).items).toEqual(['#T1 100', '#T2 99', '+2']);
  });

  test('남은 태그가 없으면 개수를 표시하지 않는다', () => {
    expect(renderTags(makeTags(2)).items).toEqual(['#T1 100', '#T2 99']);
  });

  test('한 줄에 들어가지 않는 태그는 나머지 개수에 넣는다', () => {
    const items = renderTags(makeTags(5, '조금 긴 태그 이름')).items ?? [];
    const shown = items.length - 1;
    expect(shown).toBeGreaterThan(0);
    expect(shown).toBeLessThan(5);
    expect(items.at(-1)).toBe(`+${5 - shown}`);
  });

  test('태그 하나가 한 줄보다 길면 이름만 자르고 숫자는 남긴다', () => {
    const items = renderTags([
      { name: '아주 긴 태그 이름 '.repeat(10), count: 7 },
      { name: 'B', count: 1 },
    ]).items;
    expect(items).toHaveLength(2);
    expect(items?.[0]).toMatch(/^#아주 긴 .*… 7$/);
    expect(items?.[1]).toBe('+1');
  });

  test('태그 이름의 특수문자를 변환한다', () => {
    expect(renderTags([{ name: 'C<&>', count: 1 }]).items).toEqual(['#C&lt;&amp;&gt; 1']);
  });

  test('태그가 없으면 상자를 숨기고 카드를 낮춘다', () => {
    expect(renderTags([])).toEqual({ height: 126, items: undefined });
  });
});
