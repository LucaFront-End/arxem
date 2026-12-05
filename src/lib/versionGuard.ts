const CHECK_THROTTLE_MS = 5 * 60 * 1000;

let staleBuildDetected = false;
let initialized = false;
let lastCheckAt = 0;

function extractBundleSrc(html: string): string | null {
  const match = html.match(/<script[^>]+type=["']module["'][^>]+src=["'](\/assets\/index-[^"']+)["']/i);
  return match?.[1] ?? null;
}

export function isStaleBuildDetected(): boolean {
  return staleBuildDetected;
}

export function initVersionGuard(): void {
  if (typeof window === 'undefined' || initialized) {
    return;
  }
  initialized = true;

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => regs.forEach((r) => r.unregister()))
      .catch(() => {});
  }

  if ('caches' in window) {
    caches
      .keys()
      .then((keys) => keys.forEach((k) => caches.delete(k)))
      .catch(() => {});
  }

  window.addEventListener('vite:preloadError', () => {
    window.location.reload();
  });

  const bootSrc =
    document.querySelector('script[type="module"][src*="/assets/index-"]')?.getAttribute('src') ?? null;

  if (!bootSrc) {
    return;
  }

  const checkForNewerBuild = async () => {
    if (staleBuildDetected) {
      return;
    }
    const now = Date.now();
    if (now - lastCheckAt < CHECK_THROTTLE_MS) {
      return;
    }
    lastCheckAt = now;

    try {
      const response = await fetch(`/?_vc=${now}`, {
        cache: 'no-store',
        headers: { Accept: 'text/html' },
      });
      if (!response.ok) {
        return;
      }
      const html = await response.text();
      const liveSrc = extractBundleSrc(html);
      if (liveSrc && liveSrc !== bootSrc) {
        staleBuildDetected = true;
      }
    } catch {
      // Ignore transient offline/network errors during background version checks
    }
  };

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      void checkForNewerBuild();
    }
  });

  window.addEventListener('focus', () => {
    void checkForNewerBuild();
  });
}
