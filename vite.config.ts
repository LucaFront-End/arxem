import path from 'path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import {
  generateCatalogFeed,
  type FeedFormat,
  type FeedMarketplace
} from './src/lib/catalogFeed'
import { fetchLiveCatalogWithWixAndBanxico } from './src/lib/wixHeadless'

function arxemCatalogFeedPlugin(): Plugin {
  const attachFeedMiddleware = (middlewares: {
    use: (
      handler: (
        req: {
          url?: string
          method?: string
          headers: Record<string, string | string[] | undefined>
        },
        res: {
          statusCode: number
          setHeader: (name: string, value: string) => void
          end: (chunk?: string) => void
        },
        next: () => void
      ) => void | Promise<void>
    ) => void
  }) => {
    middlewares.use(async (req, res, next) => {
      const parsed = new URL(req.url || '/', 'http://localhost:5173')
      const pathname = parsed.pathname.toLowerCase()

      const isCatalogEndpoint = pathname === '/api/catalog'
      const isFeedEndpoint =
        pathname === '/api/feed' || pathname.startsWith('/catalog-feed/')

      if (!isCatalogEndpoint && !isFeedEndpoint) {
        next()
        return
      }

      try {
        const liveCatalog = await fetchLiveCatalogWithWixAndBanxico()

        res.setHeader(
          'Cache-Control',
          'no-store, no-cache, max-age=0, must-revalidate'
        )
        res.setHeader('Access-Control-Allow-Origin', '*')
        res.setHeader(
          'X-FX-Base-Rate',
          String(liveCatalog.exchangeRate.baseRate)
        )
        res.setHeader(
          'X-FX-Margin-MXN',
          String(liveCatalog.exchangeRate.marginMxn)
        )
        res.setHeader(
          'X-FX-Effective-Rate',
          String(liveCatalog.exchangeRate.effectiveRate)
        )
        res.setHeader('X-FX-Source', liveCatalog.exchangeRate.source)
        res.setHeader(
          'X-Wix-CMS-USD-Items',
          String(liveCatalog.cmsUsdItemsCount)
        )

        if (isCatalogEndpoint) {
          res.statusCode = 200
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.end(req.method === 'HEAD' ? '' : JSON.stringify(liveCatalog))
          return
        }

        const fwdHost = req.headers['x-forwarded-host']
        const hostHdr = req.headers.host
        const rawHost =
          (Array.isArray(fwdHost) ? fwdHost[0] : fwdHost) ||
          (Array.isArray(hostHdr) ? hostHdr[0] : hostHdr) ||
          'localhost:5173'
        const proto =
          rawHost.startsWith('localhost') || rawHost.startsWith('127.')
            ? 'http'
            : 'https'
        const domainParam = parsed.searchParams.get('domain')
        const baseUrl =
          domainParam && /^https?:\/\//i.test(domainParam)
            ? domainParam.replace(/\/+$/, '')
            : `${proto}://${rawHost}`

        const mpParam =
          parsed.searchParams.get('marketplace')?.toLowerCase() ?? ''
        const marketplace: FeedMarketplace =
          mpParam === 'google' ||
          mpParam === 'merchant' ||
          pathname.includes('merchant')
            ? 'google'
            : 'facebook'

        const fmtParam = parsed.searchParams.get('format')?.toLowerCase() ?? ''
        let format: FeedFormat = marketplace === 'google' ? 'tsv' : 'xml'
        if (fmtParam === 'csv' || pathname.endsWith('.csv')) format = 'csv'
        else if (fmtParam === 'tsv' || pathname.endsWith('.tsv')) format = 'tsv'
        else if (fmtParam === 'xml' || pathname.endsWith('.xml')) format = 'xml'

        const expandVariants = parsed.searchParams.get('variants') !== 'false'

        const result = generateCatalogFeed({
          baseUrl,
          format,
          marketplace,
          expandVariants,
          products: liveCatalog.products
        })

        res.statusCode = 200
        res.setHeader('Content-Type', result.contentType)
        res.setHeader('X-Feed-Items', String(result.itemCount))
        res.end(req.method === 'HEAD' ? '' : result.body)
      } catch (err) {
        res.statusCode = 500
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.end(
          JSON.stringify({
            error: 'Catalog endpoint error',
            message: err instanceof Error ? err.message : 'Unknown error'
          })
        )
      }
    })
  }

  return {
    name: 'arxem-catalog-feed',
    configureServer(server) {
      attachFeedMiddleware(server.middlewares)
    },
    configurePreviewServer(server) {
      attachFeedMiddleware(server.middlewares)
    }
  }
}

export default defineConfig({
  plugins: [react(), arxemCatalogFeedPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
    host: true
  }
})
