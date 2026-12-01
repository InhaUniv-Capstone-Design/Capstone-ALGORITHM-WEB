// 빌드 후 dist/ 파일 목록으로 서비스 워커(dist/sw.js)를 만든다.
// 한 번 연 사이트를 인터넷이 끊겨도 다시 열 수 있게 하기 위함(부스 시연 대비).
// 개발 서버(npm run dev)에는 적용되지 않는다.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import type { Plugin } from 'vite';

function listFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? listFiles(p) : [p];
  });
}

export function offlinePlugin(): Plugin {
  let outDir = 'dist';
  return {
    name: 'yakyeon-offline-sw',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    writeBundle() {
      const files = listFiles(outDir)
        .map((p) => relative(outDir, p).split(sep).join('/'))
        .filter((f) => f !== 'sw.js' && !f.endsWith('.map'))
        .sort();
      // 파일 이름(내용 해시 포함)과 index.html 내용이 바뀌면 버전도 바뀐다
      const hash = createHash('sha256');
      for (const f of files) hash.update(f);
      hash.update(readFileSync(join(outDir, 'index.html')));
      const version = hash.digest('hex').slice(0, 12);
      const precache = ['./', ...files];
      writeFileSync(join(outDir, 'sw.js'), swSource(version, precache));
    },
  };
}

function swSource(version: string, precache: string[]): string {
  return `// 자동 생성(build/offlinePlugin.ts) — 직접 고치지 마세요.
const CACHE = 'yakyeon-${version}';
const PRECACHE = ${JSON.stringify(precache)};
// 폰트 CSS·글꼴 파일을 받는 외부 주소(이것만 따로 저장)
const FONT_HOST = 'cdn.jsdelivr.net';
const SCOPE = self.registration.scope;
// 서버가 붙이는 Vary(Origin 등) 때문에 저장본을 못 찾는 일이 없게 한다
const MATCH = { ignoreVary: true };

const inScope = (url) => url.startsWith(SCOPE);
const isFont = (url) => new URL(url).hostname === FONT_HOST;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('yakyeon-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function put(request, response) {
  if (response && (response.ok || response.type === 'opaque')) {
    const cache = await caches.open(CACHE);
    await cache.put(request, response.clone());
  }
  return response;
}

// 페이지 이동: 새 배포를 바로 받도록 네트워크 먼저, 끊겼거나 4초 넘게 걸리면 저장본
async function networkFirst(request) {
  try {
    const response = await Promise.race([
      fetch(request),
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 4000)),
    ]);
    return await put(request, response);
  } catch (e) {
    const cached =
      (await caches.match(request, { ignoreSearch: true, ignoreVary: true })) ||
      (await caches.match(new URL('./', SCOPE).href, MATCH)) ||
      (await caches.match(new URL('index.html', SCOPE).href, MATCH));
    if (cached) return cached;
    throw e;
  }
}

// 그 밖의 파일: 이름에 내용 해시가 붙어 있으므로 저장본 먼저
async function cacheFirst(request) {
  const cached = await caches.match(request, MATCH);
  if (cached) return cached;
  return put(request, await fetch(request));
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = request.url;
  if (request.mode === 'navigate' && inScope(url)) event.respondWith(networkFirst(request));
  else if (inScope(url) || isFont(url)) event.respondWith(cacheFirst(request));
});

// 서비스 워커가 켜지기 전에 이미 받은 파일(폰트 등)도 페이지가 알려 주면 저장해 둔다
self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || data.type !== 'cache-urls' || !Array.isArray(data.urls)) return;
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.all(
        data.urls
          .filter((u) => typeof u === 'string' && (inScope(u) || isFont(u)))
          .map(async (u) => {
            if (await cache.match(u, MATCH)) return;
            try {
              const response = await fetch(u, { mode: isFont(u) ? 'cors' : 'same-origin' });
              if (response.ok) await cache.put(u, response);
            } catch (e) {
              /* 못 받으면 건너뜀 */
            }
          }),
      ),
    ),
  );
});
`;
}
