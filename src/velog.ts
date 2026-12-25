// 벨로그와 통신하는 코드는 모두 이 파일에 둡니다.
// 벨로그 API는 공식 문서가 없어 예고 없이 바뀔 수 있습니다.
// 참고: https://github.com/velog-io/velog/tree/main/apps/server/src/graphqlㅎ

const VELOG_API = 'https://v3.velog.io/graphql';
// GitHub은 이미지를 약 4초까지만 기다립니다. 그 안에 안내 카드라도 보내려면
// 프로필과 사진 조회를 합쳐 3.5초 안에 끝나야 합니다.
const API_TIMEOUT_MS = 2_500;

const IMAGE_HOSTS = new Set(['velog.velcdn.com', 'images.velog.io']);
const IMAGE_TIMEOUT_MS = 1_000;
// 벨로그는 줄인 사진을 주지 않아 원본을 그대로 넣어야 합니다.
// base64로 바꾸면 약 1.33배가 되므로 Vercel 응답 한도(4.5MB)보다 넉넉히 작게 잡습니다.
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

// 실제 벨로그 아이디는 소문자, 숫자, -, _ 로 된 3~16자입니다.
// 예외가 있을 수 있어 길이는 조금 넉넉하게 허용합니다.
const USERNAME_PATTERN = /^[a-z0-9_-]{1,32}$/;

const PROFILE_QUERY = `
  query VelogCard($username: String!) {
    user(input: { username: $username }) {
      username
      profile { display_name short_bio thumbnail }
      followers_count
      followings_count
    }
    userTags(input: { username: $username }) {
      posts_count
      tags { name posts_count }
    }
  }
`;

export interface VelogTag {
  name: string;
  count: number;
}

export interface VelogProfile {
  username: string;
  displayName: string;
  bio: string;
  thumbnail: string | null;
  posts: number;
  followers: number;
  followings: number;
  // 벨로그가 준 순서 그대로입니다.
  tags: VelogTag[];
}

// 벨로그가 응답하지 않거나 알 수 없는 응답을 준 경우입니다. 없는 아이디는 오류가 아닙니다.
export class VelogError extends Error {
  override name = 'VelogError';
}

interface ProfileResponse {
  data?: {
    user?: {
      username: string;
      profile: { display_name: string; short_bio: string; thumbnail: string | null };
      followers_count: number;
      followings_count: number;
    } | null;
    userTags?: {
      posts_count: number;
      tags: { name: string | null; posts_count: number | null }[];
    } | null;
  } | null;
  errors?: { extensions?: { name?: string } }[];
}

// 앞의 @를 떼고 소문자로 바꿉니다. 아이디 형식이 아니면 null을 돌려줍니다.
export function parseUsername(input: string): string | null {
  const username = input.trim().replace(/^@/, '').toLowerCase();
  return USERNAME_PATTERN.test(username) ? username : null;
}

// 프로필을 조회합니다. 없는 아이디면 null, 조회에 실패하면 VelogError를 던집니다.
export async function fetchProfile(username: string): Promise<VelogProfile | null> {
  const { data, errors } = await requestProfile(username);

  if (errors?.length) {
    if (errors.every((error) => error.extensions?.name === 'not found')) return null;
    throw new VelogError('벨로그가 오류를 반환했습니다.');
  }
  if (data?.user === null) return null;
  if (!data?.user?.profile || !data.userTags) {
    throw new VelogError('벨로그 응답에 필요한 정보가 없습니다.');
  }

  const { user, userTags } = data;
  return {
    username: user.username,
    displayName: user.profile.display_name,
    bio: user.profile.short_bio,
    thumbnail: user.profile.thumbnail,
    posts: userTags.posts_count,
    followers: user.followers_count,
    followings: user.followings_count,
    tags: userTags.tags.flatMap(({ name, posts_count }) =>
      name && posts_count ? [{ name, count: posts_count }] : [],
    ),
  };
}

async function requestProfile(username: string): Promise<ProfileResponse> {
  try {
    const response = await fetch(VELOG_API, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ query: PROFILE_QUERY, variables: { username } }),
      signal: AbortSignal.timeout(API_TIMEOUT_MS),
    });
    // 없는 아이디는 상태 코드 404와 함께 JSON으로 오므로 상태 코드만으로 판단하지 않습니다.
    return ((await response.json()) as ProfileResponse | null) ?? {};
  } catch (cause) {
    throw new VelogError('벨로그에 연결하지 못했습니다.', { cause });
  }
}

/**
 * 프로필 사진을 받아 SVG에 넣을 수 있는 data URI로 바꿉니다.
 * 허용하지 않는 주소이거나, 너무 크거나, 받지 못하면 null을 돌려줍니다.
 */
export async function fetchThumbnail(input: string): Promise<string | null> {
  const url = parseImageUrl(input);
  if (!url) return null;

  try {
    const response = await fetch(url, {
      // 허용한 도메인 밖으로 넘어가지 않도록 리다이렉트를 따라가지 않습니다.
      redirect: 'error',
      signal: AbortSignal.timeout(IMAGE_TIMEOUT_MS),
    });
    const bytes = response.ok ? await readLimited(response, MAX_IMAGE_BYTES) : null;
    const type = bytes && detectImageType(bytes);
    return type ? `data:${type};base64,${bytes.toString('base64')}` : null;
  } catch {
    return null;
  }
}

function parseImageUrl(input: string): URL | null {
  if (!URL.canParse(input)) return null;
  const url = new URL(input);
  // host에는 포트가 포함되므로 다른 포트도 함께 걸러집니다.
  return url.protocol === 'https:' && IMAGE_HOSTS.has(url.host) ? url : null;
}

/** 크기를 미리 알 수 없는 응답도 있어, 받으면서 세다가 한도를 넘으면 바로 멈춥니다. */
async function readLimited(response: Response, limit: number): Promise<Buffer | null> {
  if (Number(response.headers.get('content-length')) > limit) {
    await response.body?.cancel();
    return null;
  }
  if (!response.body) return null;

  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.byteLength;
    if (size > limit) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

/** content-type이 실제 내용과 다른 사진이 있어 파일 앞부분으로 형식을 판단합니다. */
function detectImageType(bytes: Buffer): string | null {
  const head = bytes.toString('latin1', 0, 12);
  if (head.startsWith('\x89PNG\r\n\x1a\n')) return 'image/png';
  if (head.startsWith('\xff\xd8\xff')) return 'image/jpeg';
  if (head.startsWith('GIF8')) return 'image/gif';
  if (head.startsWith('RIFF') && head.endsWith('WEBP')) return 'image/webp';
  return null;
}
