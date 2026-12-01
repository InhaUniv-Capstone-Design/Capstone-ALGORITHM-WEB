import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import ErrorBoundary from './components/ErrorBoundary';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary area="화면" fullPage>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);

// 배포 사이트에서만: 한 번 연 뒤에는 인터넷이 끊겨도 다시 열 수 있게 서비스 워커 등록(build/offlinePlugin.ts)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js')
      .then(() => navigator.serviceWorker.ready)
      .then((reg) => {
        // 서비스 워커가 켜지기 전에 받은 파일(폰트 등)도 저장해 두도록 목록을 넘기고,
        // 그 뒤에 늦게 받는 파일(글꼴 등)도 받을 때마다 알려 준다
        const send = (urls: string[]) => urls.length && reg.active?.postMessage({ type: 'cache-urls', urls });
        send([location.href, ...performance.getEntriesByType('resource').map((e) => e.name)]);
        if ('PerformanceObserver' in window) {
          new PerformanceObserver((list) => send(list.getEntries().map((e) => e.name))).observe({ type: 'resource' });
        }
      })
      .catch(() => {
        /* 지원하지 않거나 실패해도 사이트는 그대로 동작 */
      });
  });
}
