import { VELOG_LOGO } from './logo.js';
import { cleanText, escapeXml, measureText, truncateText } from './text.js';
import type { Theme } from './themes.js';
import type { VelogProfile, VelogTag } from './velog.js';

// 외부 글꼴은 README에서 불러올 수 없어 기기에 있는 글꼴만 씁니다.
// Inter는 피그마에서 쓴 글꼴이고 한글이 없어, 한글은 그 뒤의 글꼴로 보입니다.
// 둘 다 없으면 맥, 윈도우, 리눅스의 기본 글꼴을 순서대로 씁니다.
const FONT_FAMILY =
  "Inter, Pretendard, -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Apple SD Gothic Neo', " +
  "'Malgun Gothic', 'Noto Sans KR', 'Noto Sans CJK KR', sans-serif";

const WIDTH = 560;
const FULL_HEIGHT = 194;
const HEIGHT_WITHOUT_TAGS = 126;

// 테두리 1 + 안쪽 여백 32
const LEFT = 33;
const RIGHT = WIDTH - LEFT;

const AVATAR_SIZE = 60;
const INFO_LEFT = LEFT + AVATAR_SIZE + 16;
const INFO_STATS_GAP = 16;
const NAME_MAX_WIDTH = 150;
const NAME_ID_GAP = 8;
const STAT_GAP = 20;

const TAG_BOX_TOP = 113;
const TAG_BOX_HEIGHT = 48;
const TAG_BOX_PADDING = 17;
const TAG_GAP = 16;
const TAG_FONT_SIZE = 15;
const TAG_MAX_WIDTH = RIGHT - LEFT - TAG_BOX_PADDING * 2;

export interface CardOptions {
  theme: Theme;
  // 프로필 사진의 data URI. 없으면 기본 사람 그림을 보여줍니다.
  photo: string | null;
  // 보여줄 태그 수. 한 줄에 다 들어가지 않으면 더 적게 보여줍니다.
  tagLimit: number;
}

export function renderCard(
  profile: VelogProfile,
  { theme, photo, tagLimit }: CardOptions,
): string {
  const name = cleanText(profile.displayName) || profile.username;
  const stats = renderStats(profile, theme);
  const tags = sortTags(profile.tags);

  return renderFrame(
    tags.length ? FULL_HEIGHT : HEIGHT_WITHOUT_TAGS,
    theme,
    `${name}(@${profile.username})의 벨로그`,
    [
      renderAvatar(photo, theme),
      renderInfo(name, profile, stats.left - INFO_STATS_GAP - INFO_LEFT, theme),
      stats.svg,
      tags.length ? renderTags(tags, tagLimit, theme) : '',
    ].join(''),
  );
}

// 없는 아이디나 벨로그 장애처럼 프로필을 보여줄 수 없을 때 쓰는 안내 카드입니다.
export function renderNotice(title: string, description: string, theme: Theme): string {
  const maxWidth = RIGHT - INFO_LEFT;
  const shownTitle = truncateText(cleanText(title), maxWidth, 20);
  const shownDescription = truncateText(cleanText(description), maxWidth, 14);

  return renderFrame(
    HEIGHT_WITHOUT_TAGS,
    theme,
    cleanText(title),
    renderAvatar(null, theme) +
      `<text x="${INFO_LEFT}" y="59.5" font-size="20" font-weight="600" fill="${theme.text}">${escapeXml(shownTitle)}</text>` +
      `<text x="${INFO_LEFT}" y="84.5" font-size="14" fill="${theme.subText}">${escapeXml(shownDescription)}</text>`,
  );
}

const nameCollator = new Intl.Collator('ko');

// 글이 많은 순서로, 글 수가 같으면 이름순으로 정렬합니다. 보이는 글자가 없는 태그는 뺍니다.
export function sortTags(tags: VelogTag[]): VelogTag[] {
  return tags
    .map(({ name, count }) => ({ name: cleanText(name), count }))
    .filter(({ name }) => name)
    .sort((a, b) => b.count - a.count || nameCollator.compare(a.name, b.name));
}

// 배경, 테두리, 로고가 있는 빈 카드에 내용을 넣습니다.
function renderFrame(height: number, theme: Theme, title: string, content: string): string {
  const { background } = theme;
  let defs = '';
  let fill = background;

  if (typeof background !== 'string') {
    const stops = background.stops
      .map(({ offset, color }) => `<stop offset="${offset}" stop-color="${color}"/>`)
      .join('');
    // 태그가 없어 카드가 낮아지면 그라데이션도 같은 비율로 줄입니다.
    const transform = `scale(1 ${height / FULL_HEIGHT}) ${background.transform}`;
    defs = `<defs><radialGradient id="background" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="10" gradientTransform="${transform}">${stops}</radialGradient></defs>`;
    fill = 'url(#background)';
  }

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${height}" viewBox="0 0 ${WIDTH} ${height}" role="img" font-family="${FONT_FAMILY}">` +
    `<title>${escapeXml(title)}</title>${defs}` +
    `<rect x="0.5" y="0.5" width="${WIDTH - 1}" height="${height - 1}" fill="${fill}" stroke="${theme.border}"/>` +
    `<image x="5" y="5" width="24" height="24" href="${VELOG_LOGO}"/>` +
    `${content}</svg>`
  );
}

function renderAvatar(photo: string | null, theme: Theme): string {
  const picture = photo
    ? `<image width="${AVATAR_SIZE}" height="${AVATAR_SIZE}" preserveAspectRatio="xMidYMid slice" href="${escapeXml(photo)}"/>`
    : `<g fill="${theme.avatarPerson}"><circle cx="30" cy="24" r="10"/><ellipse cx="30" cy="54" rx="19" ry="16"/></g>`;

  return (
    `<clipPath id="avatar"><circle cx="30" cy="30" r="30"/></clipPath>` +
    `<g transform="translate(${LEFT} ${LEFT})" clip-path="url(#avatar)">` +
    `<rect width="${AVATAR_SIZE}" height="${AVATAR_SIZE}" fill="${theme.avatarBackground}"/>${picture}</g>`
  );
}

// 이름, 아이디, 소개를 maxWidth 안에 그립니다.
function renderInfo(
  fullName: string,
  profile: VelogProfile,
  maxWidth: number,
  theme: Theme,
): string {
  const fullId = `@${profile.username}`;
  // 숫자가 커서 자리가 좁아져도 아이디가 사라지지 않게 40%까지는 남겨 둡니다.
  const reservedForId = Math.min(measureText(fullId, 16), maxWidth * 0.4);
  const name = truncateText(
    fullName,
    Math.min(NAME_MAX_WIDTH, maxWidth - NAME_ID_GAP - reservedForId),
    22,
  );
  const id = truncateText(fullId, maxWidth - NAME_ID_GAP - measureText(name, 22), 16);
  const bio = truncateText(cleanText(profile.bio), maxWidth, 14);

  // 소개가 없으면 이름을 사진 가운데 높이에 맞춥니다.
  const nameY = bio ? 59.5 : 71;

  return (
    // 폭은 어림한 값이라, 글꼴이 예상보다 넓어도 숫자를 침범하지 않게 잘라냅니다.
    `<clipPath id="info"><rect x="${INFO_LEFT}" y="${LEFT}" width="${maxWidth}" height="${AVATAR_SIZE}"/></clipPath>` +
    `<g clip-path="url(#info)">` +
    // 아이디를 이름 바로 뒤에 이어 그려, 글꼴이 달라도 간격이 일정합니다.
    `<text x="${INFO_LEFT}" y="${nameY}" font-size="22" font-weight="600" fill="${theme.text}">${escapeXml(name)}` +
    `<tspan dx="${NAME_ID_GAP}" dy="-1.5" font-size="16" font-weight="400" fill="${theme.subText}">${escapeXml(id)}</tspan></text>` +
    (bio
      ? `<text x="${INFO_LEFT}" y="84.5" font-size="14" fill="${theme.subText}">${escapeXml(bio)}</text>`
      : '') +
    `</g>`
  );
}

// 글, 팔로워, 팔로잉을 오른쪽 끝부터 그리고, 차지한 영역의 왼쪽 위치를 함께 돌려줍니다.
function renderStats(profile: VelogProfile, theme: Theme): { svg: string; left: number } {
  const stats = [
    { label: '팔로잉', value: profile.followings },
    { label: '팔로워', value: profile.followers },
    { label: '글', value: profile.posts },
  ];

  let svg = '';
  let left = RIGHT + STAT_GAP;
  for (const { label, value } of stats) {
    const number = formatNumber(value);
    const width = Math.max(measureText(number, 20), measureText(label, 13));
    left -= STAT_GAP + width;
    const center = round(left + width / 2);
    svg +=
      `<text x="${center}" y="59.5" font-size="20" font-weight="600" fill="${theme.text}">${number}</text>` +
      `<text x="${center}" y="81.5" font-size="13" fill="${theme.subText}">${label}</text>`;
  }
  return { svg: `<g text-anchor="middle">${svg}</g>`, left: round(left) };
}

// 정렬된 태그를 한 줄에 들어가는 만큼 그리고, 나머지는 +8처럼 개수로 보여줍니다.
function renderTags(tags: VelogTag[], limit: number, theme: Theme): string {
  let shown = tags.slice(0, limit);
  while (shown.length > 1 && measureTags(shown, tags.length) > TAG_MAX_WIDTH) {
    shown = shown.slice(0, -1);
  }

  // 태그 하나도 한 줄을 넘으면 이름을 자릅니다.
  const [first] = shown;
  const overflow = measureTags(shown, tags.length) - TAG_MAX_WIDTH;
  if (first && overflow > 0) {
    const maxWidth = measureText(first.name, TAG_FONT_SIZE) - overflow;
    shown = [{ ...first, name: truncateText(first.name, maxWidth, TAG_FONT_SIZE) }];
  }

  // 한 줄로 이어 그려, 글꼴이 달라도 태그 사이 간격이 일정합니다.
  const items = shown.map(
    ({ name, count }, index) =>
      `<tspan${index ? ` dx="${TAG_GAP}"` : ''}>#${escapeXml(name)} </tspan>` +
      `<tspan font-weight="600">${formatNumber(count)}</tspan>`,
  );
  const rest = tags.length - shown.length;
  if (rest) items.push(`<tspan dx="${TAG_GAP}" fill="${theme.subText}">+${rest}</tspan>`);

  const box = `x="${LEFT + 0.5}" y="${TAG_BOX_TOP + 0.5}" width="${RIGHT - LEFT - 1}" height="${TAG_BOX_HEIGHT - 1}"`;
  return (
    `<clipPath id="tags"><rect ${box}/></clipPath>` +
    `<rect ${box} fill="none" stroke="${theme.tagBorder}"/>` +
    `<text x="${LEFT + TAG_BOX_PADDING}" y="141.5" font-size="${TAG_FONT_SIZE}" fill="${theme.text}" clip-path="url(#tags)">${items.join('')}</text>`
  );
}

// 태그와 나머지 개수를 한 줄에 놓았을 때의 폭입니다.
function measureTags(shown: VelogTag[], total: number): number {
  const texts = shown.map(({ name, count }) => `#${name} ${formatNumber(count)}`);
  if (total > shown.length) texts.push(`+${total - shown.length}`);
  return texts.reduce(
    (sum, text) => sum + measureText(text, TAG_FONT_SIZE),
    TAG_GAP * (texts.length - 1),
  );
}

function formatNumber(value: number): string {
  return value.toLocaleString('en-US');
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}
