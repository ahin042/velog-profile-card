// 서버에는 화면 글꼴이 없어 글자 폭을 정확히 잴 수 없습니다.
// 여러 기본 글꼴(굵게 포함) 중 넓은 쪽에 맞춘 값으로 어림해, 글자가 넘치는 일을 막습니다.
// 폭은 글자 크기를 1로 봤을 때의 비율입니다.
const CHAR_WIDTHS = new Map<string, number>(
  (
    [
      [0.3, " ',.Iijl"],
      [0.35, '!:;|'],
      [0.4, '()/[\\]frt{}'],
      [0.45, '-'],
      [0.5, '"'],
      [0.55, '*`z'],
      [0.6, '17J_aceksvxy'],
      [0.65, '#$+02345689<=>?FLTZ^bdghnopqu'],
      [0.7, 'EPSVXY~'],
      [0.75, '&ABCDHKNRU'],
      [0.8, 'GOQ'],
      [0.85, 'w'],
      [0.95, 'Mm'],
      [1, '%W'],
      [1.05, '@'],
    ] as const
  ).flatMap(([width, chars]) => [...chars].map((char) => [char, width] as const)),
);
const HANGUL_WIDTH = 0.92;
const LATIN_EXTENDED_WIDTH = 0.75;
const EMOJI_WIDTH = 1.4;
const DEFAULT_WIDTH = 1;

const ELLIPSIS = '…';

// 이모지나 조합 문자가 중간에서 잘리지 않도록 눈에 보이는 한 글자 단위로 나눕니다.
const segmenter = new Intl.Segmenter('ko', { granularity: 'grapheme' });

const XML_ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

// SVG에 넣어도 안전하도록 특수문자를 바꿉니다.
export function escapeXml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => XML_ENTITIES[char] ?? char);
}

// 줄바꿈과 연속 공백을 한 칸으로 줄입니다.
 // SVG를 깨뜨리는 제어 문자와 글자 방향을 뒤집는 문자도 함께 없앱니다.

export function cleanText(text: string): string {
  return text
    .replace(/[\s\p{Cc}\p{Cs}\uFFFE\uFFFF\u202A-\u202E\u2066-\u2069]+/gu, ' ')
    .trim();
}

// 글자가 차지할 폭을 어림합니다. 실제보다 조금 넓게 나옵니다.
export function measureText(text: string, fontSize: number): number {
  return splitGraphemes(text).reduce((sum, char) => sum + charWidth(char), 0) * fontSize;
}

// maxWidth를 넘으면 뒤를 자르고 …를 붙입니다.
export function truncateText(text: string, maxWidth: number, fontSize: number): string {
  if (measureText(text, fontSize) <= maxWidth) return text;

  const limit = maxWidth / fontSize - charWidth(ELLIPSIS);
  let width = 0;
  let result = '';
  for (const char of splitGraphemes(text)) {
    width += charWidth(char);
    if (width > limit) break;
    result += char;
  }
  return result.trimEnd() + ELLIPSIS;
}

function splitGraphemes(text: string): string[] {
  return Array.from(segmenter.segment(text), ({ segment }) => segment);
}

function charWidth(char: string): number {
  const known = CHAR_WIDTHS.get(char);
  if (known !== undefined) return known;
  if (/^\p{Script=Hangul}/u.test(char)) return HANGUL_WIDTH;
  if (/^[\u00A1-\u024F]/.test(char)) return LATIN_EXTENDED_WIDTH;
  if (/\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(char)) return EMOJI_WIDTH;
  return DEFAULT_WIDTH;
}
