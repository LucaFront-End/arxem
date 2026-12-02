import path from 'path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import {
  generateCatalogFeed,
  type FeedFormat,
  type FeedMarketplace
} from './src/lib/catalogFeed'
import {
  DEFAULT_FX_MARGIN_MXN,
  DEFAULT_WIX_CLIENT_ID,
  DEFAULT_WIX_SITE_ID,
  WIX_CHECKOUT_BASE_URL,
  fetchLiveCatalogWithWixAndBanxico
} from './src/lib/wixHeadless'
import { createArxemWixCheckout } from './src/lib/wixCheckout'
import { fetchNormalizedWixOrder } from './src/lib/wixOrder'
import { generateArxemSitemapXml } from './src/lib/sitemapGenerator'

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

      const isSitemapEndpoint =
        pathname === '/api/sitemap' ||
        pathname === '/sitemap.xml' ||
        pathname.startsWith('/sitemap-')
      const isCheckoutEndpoint = pathname === '/api/checkout'
      const isOrderEndpoint = pathname === '/api/order'
      const isCatalogEndpoint = pathname === '/api/catalog'
      const isFeedEndpoint =
        pathname === '/api/feed' || pathname.startsWith('/catalog-feed/')
      const isTrackingConfigEndpoint = pathname === '/api/tracking-config'

      if (
        !isSitemapEndpoint &&
        !isCheckoutEndpoint &&
        !isOrderEndpoint &&
        !isCatalogEndpoint &&
        !isFeedEndpoint &&
        !isTrackingConfigEndpoint
      ) {
        next()
        return
      }

      if (isTrackingConfigEndpoint) {
        try {
          let body: Record<string, unknown> | undefined
          if (req.method === 'POST') {
            const chunks: Uint8Array[] = []
            for await (const chunk of req as unknown as AsyncIterable<Uint8Array>) {
              chunks.push(chunk instanceof Uint8Array ? chunk : new Uint8Array(chunk))
            }
            const bodyStr = Buffer.concat(chunks).toString('utf-8')
            body = bodyStr ? JSON.parse(bodyStr) : {}
          }
          const { default: trackingHandler } = await import('./api/tracking-config')
          const apiReq = {
            method: req.method,
            headers: req.headers as Record<string, string | string[] | undefined>,
            query: Object.fromEntries(parsed.searchParams.entries()),
            body
          }
          const apiRes = {
            status(code: number) {
              res.statusCode = code
              return apiRes
            },
            json(payload: unknown) {
              if (!res.headersSent) {
                res.setHeader('Content-Type', 'application/json; charset=utf-8')
              }
              res.end(JSON.stringify(payload))
            },
            end(chunk?: string) {
              res.end(chunk ?? '')
            },
            setHeader(name: string, value: string) {
              res.setHeader(name, value)
            }
          }
          await trackingHandler(apiReq, apiRes)
        } catch (err) {
          res.statusCode = 500
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.end(
            JSON.stringify({
              error: 'Tracking config handler failed',
              message: err instanceof Error ? err.message : 'Unknown error'
            })
          )
        }
        return
      }

      if (isSitemapEndpoint) {
        res.setHeader(
          'Cache-Control',
          'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0, s-maxage=0'
        )
        res.setHeader('Access-Control-Allow-Origin', '*')
        res.setHeader('Content-Type', 'application/xml; charset=utf-8')
        let type = parsed.searchParams.get('type') || ''
        if (!type) {
          if (pathname.includes('sitemap-pages')) type = 'pages'
          else if (pathname.includes('sitemap-landings')) type = 'landings'
          else if (pathname.includes('sitemap-categorias')) type = 'categorias'
          else if (pathname.includes('sitemap-industrias')) type = 'industrias'
          else if (pathname.includes('sitemap-productos')) type = 'productos'
          else type = 'index'
        }
        const xml = await generateArxemSitemapXml({ type })
        res.statusCode = 200
        res.end(req.method === 'HEAD' ? '' : xml)
        return
      }

      if (isCheckoutEndpoint) {
        res.setHeader('Cache-Control', 'no-store, no-cache, max-age=0, must-revalidate')
        res.setHeader('Access-Control-Allow-Origin', '*')
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        if (req.method === 'OPTIONS') {
          res.statusCode = 200
          res.end('')
          return
        }
        if (req.method !== 'POST') {
          res.statusCode = 405
          res.end(JSON.stringify({ error: 'Method Not Allowed' }))
          return
        }
        try {
          const chunks: Uint8Array[] = []
          for await (const chunk of req as unknown as AsyncIterable<Uint8Array>) {
            chunks.push(chunk instanceof Uint8Array ? chunk : new Uint8Array(chunk))
          }
          const bodyStr = Buffer.concat(chunks).toString('utf-8')
          const body = bodyStr ? JSON.parse(bodyStr) : {}
          const result = await createArxemWixCheckout({
            items: Array.isArray(body.items) ? body.items : [],
            origin: body.origin || 'http://localhost:5173',
            visitorAccessToken: body.visitorAccessToken,
            apiKey: process.env.WIX_API_KEY?.trim() || undefined,
            siteId: process.env.WIX_SITE_ID?.trim() || DEFAULT_WIX_SITE_ID,
            clientId: process.env.WIX_CLIENT_ID?.trim() || DEFAULT_WIX_CLIENT_ID,
            banxicoToken: process.env.BANXICO_TOKEN?.trim() || undefined,
            marginMxn: process.env.FX_MARGIN_MXN
              ? Number(process.env.FX_MARGIN_MXN)
              : DEFAULT_FX_MARGIN_MXN,
            checkoutBaseUrl:
              process.env.WIX_CHECKOUT_BASE_URL?.trim() || WIX_CHECKOUT_BASE_URL
          })
          res.statusCode = 200
          res.end(JSON.stringify(result))
        } catch (err) {
          res.statusCode = 500
          res.end(
            JSON.stringify({
              error: 'Checkout creation failed',
              message: err instanceof Error ? err.message : 'Unknown error'
            })
          )
        }
        return
      }

      if (isOrderEndpoint) {
        res.setHeader('Cache-Control', 'no-store, no-cache, max-age=0, must-revalidate')
        res.setHeader('Access-Control-Allow-Origin', '*')
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        const orderId = parsed.searchParams.get('orderId') || ''
        if (!orderId) {
          res.statusCode = 400
          res.end(JSON.stringify({ error: 'Missing orderId parameter' }))
          return
        }
        const apiKey = process.env.WIX_API_KEY?.trim() || ''
        if (!apiKey) {
          res.statusCode = 404
          res.end(JSON.stringify({ error: 'Order lookup requires WIX_API_KEY', orderId }))
          return
        }
        const order = await fetchNormalizedWixOrder({
          orderId,
          apiKey,
          siteId: process.env.WIX_SITE_ID?.trim() || DEFAULT_WIX_SITE_ID
        })
        if (!order) {
          res.statusCode = 404
          res.end(JSON.stringify({ error: 'Order not found', orderId }))
          return
        }
        res.statusCode = 200
        res.end(JSON.stringify(order))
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
