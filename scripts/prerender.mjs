import fs from 'node:fs/promises';
import path from 'node:path';
import { createServer } from 'vite';

const OUT_DIR = path.resolve(process.cwd(), 'dist');
const WRITE_BATCH_SIZE = 64;

async function writeFileBatched(pages) {
  for (let i = 0; i < pages.length; i += WRITE_BATCH_SIZE) {
    const batch = pages.slice(i, i + WRITE_BATCH_SIZE);
    await Promise.all(
      batch.map(async (page) => {
        const destPath = path.join(OUT_DIR, page.fileRelPath);
        await fs.mkdir(path.dirname(destPath), { recursive: true });
        await fs.writeFile(destPath, page.html, 'utf8');
      })
    );
  }
}

async function main() {
  const startedAt = Date.now();
  const templatePath = path.join(OUT_DIR, 'index.html');
  const templateHtml = await fs.readFile(templatePath, 'utf8');

  // Node 20 (including Vercel build containers) lacks global WebSocket;
  // @supabase/realtime-js checks for a constructor when landingService imports supabase.ts.
  if (typeof globalThis.WebSocket === 'undefined') {
    globalThis.WebSocket = class WebSocketStub {};
  }

  const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'error',
    optimizeDeps: { noDiscovery: true, entries: [] }
  });

  try {
    const mod = await vite.ssrLoadModule('/src/lib/seoPrerender.ts');
    const result = await mod.generateStaticSeoPages(templateHtml);

    await writeFileBatched(result.pages);

    const elapsedMs = Date.now() - startedAt;
    console.log(
      `[seo-prerender] Generated ${result.pages.length} static HTML files in ${elapsedMs}ms (origin: ${result.origin}):`
    );
    console.table(result.counts);
  } finally {
    await vite.close();
  }
}

main().catch((err) => {
  console.error('[seo-prerender] Fatal error:', err);
  process.exit(1);
});
