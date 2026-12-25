import { describe, expect, test } from 'vitest';
import { cleanText, escapeXml, measureText, truncateText } from '../src/text.js';

describe('escapeXml', () => {
  test('특수문자를 모두 바꾼다', () => {
    expect(escapeXml(`<b a="1" c='2'>&</b>`)).toBe(
      '&lt;b a=&quot;1&quot; c=&#39;2&#39;&gt;&amp;&lt;/b&gt;',
    );
  });

  test('이미 바뀐 것처럼 보이는 글자도 그대로 보이게 한다', () => {
    expect(escapeXml('&lt;')).toBe('&amp;lt;');
  });

  test('평범한 글자는 그대로 둔다', () => {
    expect(escapeXml('안녕 C++ 😀')).toBe('안녕 C++ 😀');
  });
});

describe('cleanText', () => {
  test('줄바꿈과 연속 공백을 한 칸으로 줄인다', () => {
    expect(cleanText('  첫 줄\r\n\t둘째  줄 ')).toBe('첫 줄 둘째 줄');
  });

  test.each([
    ['제어 문자', 'a\u0000\u0008b'],
    ['짝이 없는 서로게이트', 'a\uD83Db'],
    ['XML에서 쓸 수 없는 문자', 'a\uFFFFb'],
    ['글자 방향을 뒤집는 문자', 'a\u202Eb'],
  ])('%s를 없앤다', (_, input) => {
    expect(cleanText(input)).toBe('a b');
  });

  test('이모지는 망가뜨리지 않는다', () => {
    expect(cleanText('👨‍👩‍👧 가족')).toBe('👨‍👩‍👧 가족');
  });
});

describe('truncateText', () => {
  test('폭 안에 들어가면 그대로 둔다', () => {
    expect(truncateText('사용자 이름', 150, 22)).toBe('사용자 이름');
  });

  test.each([
    '아주아주아주 긴 사용자 이름입니다',
    'WWWWWWWWWWWWWWWWWWWWWWWW',
    '한글 and English mixed 123',
    '😀😀😀😀😀😀😀😀😀😀',
  ])('길면 …로 자르고 폭을 넘지 않는다: %s', (text) => {
    const result = truncateText(text, 150, 22);

    expect(result.endsWith('…')).toBe(true);
    expect(text.startsWith(result.slice(0, -1))).toBe(true);
    expect(measureText(result, 22)).toBeLessThanOrEqual(150);
  });

  test('… 앞에 공백을 남기지 않는다', () => {
    // 가나(1.84) + 공백(0.3) + …(1) = 3.14
    expect(truncateText('가나 다라마바', 32, 10)).toBe('가나…');
  });

  test('이어진 이모지를 중간에서 자르지 않는다', () => {
    // 이모지 하나(1.4) + …(1) = 2.4
    expect(truncateText('👨‍👩‍👧👨‍👩‍👧👨‍👩‍👧', 25, 10)).toBe('👨‍👩‍👧…');
  });

  test('자리가 거의 없으면 …만 남긴다', () => {
    expect(truncateText('이름', 5, 22)).toBe('…');
  });
});
