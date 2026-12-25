import { afterEach, expect, test, vi } from 'vitest';
import { fetchThumbnail, MAX_IMAGE_BYTES } from '../src/velog.js';

const PHOTO_URL = 'https://velog.velcdn.com/images/tester/profile/photo.png';
const PNG = Buffer.from('\x89PNG\r\n\x1a\n그림', 'latin1');

function mockImage(body: BodyInit, init?: ResponseInit) {
  const fetchMock = vi.fn<typeof fetch>(async () => new Response(body, init));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

test.each([PHOTO_URL, 'https://images.velog.io/images/velog/profile/green favicon.png'])(
  '벨로그 사진을 base64로 바꾼다: %s',
  async (url) => {
    const fetchMock = mockImage(PNG);

    expect(await fetchThumbnail(url)).toBe(`data:image/png;base64,${PNG.toString('base64')}`);
    expect(fetchMock.mock.calls[0]?.[1]?.redirect).toBe('error');
  },
);

test.each([
  'http://velog.velcdn.com/a.png',
  'https://example.com/a.png',
  'https://velog.velcdn.com.example.com/a.png',
  'https://velog.velcdn.com@example.com/a.png',
  'https://velog.velcdn.com:8443/a.png',
  'https://169.254.169.254/latest/meta-data',
  'data:image/png;base64,AAAA',
  '사진 아님',
])('허용하지 않는 주소에는 요청하지 않는다: %s', async (url) => {
  const fetchMock = mockImage(PNG);

  expect(await fetchThumbnail(url)).toBeNull();
  expect(fetchMock).not.toHaveBeenCalled();
});

test.each([
  ['image/jpeg', '\xff\xd8\xff\xe0'],
  ['image/gif', 'GIF89a'],
  ['image/webp', 'RIFF\x10\x00\x00\x00WEBPVP8 '],
])('안내된 형식이 틀려도 내용으로 %s를 알아낸다', async (type, bytes) => {
  mockImage(Buffer.from(bytes, 'latin1'), { headers: { 'content-type': 'image/png' } });

  expect(await fetchThumbnail(PHOTO_URL)).toMatch(new RegExp(`^data:${type};base64,`));
});

test('사진이 아닌 내용은 넣지 않는다', async () => {
  mockImage('<svg onload="alert(1)"/>', { headers: { 'content-type': 'image/png' } });
  expect(await fetchThumbnail(PHOTO_URL)).toBeNull();
});

test('크기가 한도를 넘는다고 알려주면 받지 않는다', async () => {
  mockImage(PNG, { headers: { 'content-length': String(MAX_IMAGE_BYTES + 1) } });
  expect(await fetchThumbnail(PHOTO_URL)).toBeNull();
});

test('크기를 알려주지 않아도 한도를 넘으면 중단한다', async () => {
  const cancel = vi.fn();
  const endless = new ReadableStream<Uint8Array>({
    pull: (controller) => controller.enqueue(new Uint8Array(512 * 1024)),
    cancel,
  });
  mockImage(endless);

  expect(await fetchThumbnail(PHOTO_URL)).toBeNull();
  expect(cancel).toHaveBeenCalled();
});

test('사진 서버가 오류를 주거나 연결되지 않으면 null을 돌려준다', async () => {
  mockImage(PNG, { status: 404 });
  expect(await fetchThumbnail(PHOTO_URL)).toBeNull();

  vi.stubGlobal('fetch', async () => {
    throw new TypeError('fetch failed');
  });
  expect(await fetchThumbnail(PHOTO_URL)).toBeNull();
});
