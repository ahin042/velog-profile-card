import { expect, test } from 'vitest';
import { renderNotice } from '../src/card.js';
import { getTheme } from '../src/themes.js';

test('안내 문구를 낮은 카드에 보여준다', () => {
  const svg = renderNotice('제목', '설명', getTheme());

  expect(svg).toMatch(/^<svg [^>]*height="126"/);
  expect(svg).toContain('>제목</text>');
  expect(svg).toContain('>설명</text>');
});

test('고른 테마의 색을 쓴다', () => {
  expect(renderNotice('제목', '설명', getTheme('black'))).toContain('fill="#000000"');
});

test('문구에 들어간 특수문자를 변환한다', () => {
  const svg = renderNotice('<script>\u0000', '"&"', getTheme());

  expect(svg).not.toContain('<script');
  expect(svg).not.toContain('\u0000');
  expect(svg).toContain('&quot;&amp;&quot;');
});

test('문구가 길면 …로 자른다', () => {
  const svg = renderNotice('긴 제목 '.repeat(20), '긴 설명 '.repeat(30), getTheme());
  expect(svg.match(/…<\/text>/g)).toHaveLength(2);
});
