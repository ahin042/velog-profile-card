// Vercel 계정 없이 카드를 확인하는 개발용 서버입니다. 코드를 고치면 새로고침만 하면 됩니다.
import http from 'node:http';
import { createServer } from 'vite';

const PORT = Number(process.env.PORT ?? 3000);
const vite = await createServer({ appType: 'custom', server: { middlewareMode: true, ws: false } });

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url ?? '/', `http://localhost:${PORT}`);
  if (url.pathname !== '/api/card') {
    response.writeHead(404).end();
    return;
  }

  try {
    const { GET } = await vite.ssrLoadModule('/api/card.ts');
    const card = await GET(new Request(url));
    response.writeHead(card.status, Object.fromEntries(card.headers));
    response.end(await card.text());
  } catch (error) {
    console.error(error);
    response.writeHead(500).end();
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`http://localhost:${PORT}/api/card?name=velog&theme=gradient`);
});
