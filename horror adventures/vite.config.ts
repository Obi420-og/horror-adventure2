import { defineConfig, loadEnv, type Plugin, type ViteDevServer } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('.', import.meta.url))

/**
 * Dev only: serve the Vercel functions in /api through the Vite dev server, so
 * accounts, checkout, the Stripe webhook and cloud saves work with `npm run dev`.
 * In production Vercel runs the same files as serverless functions.
 */
function devApi(): Plugin {
  return {
    name: 'hollow-dev-api',
    apply: 'serve',
    configureServer(server: ViteDevServer) {
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url ?? '/', 'http://localhost')
        const m = url.pathname.match(/^\/api\/([a-z-]+)$/)
        if (!m) return next()
        try {
          const mod = (await server.ssrLoadModule(`/api/${m[1]}.ts`)) as { default?: { fetch: (r: Request) => Promise<Response> } }
          if (!mod.default?.fetch) return next()
          const chunks: Buffer[] = []
          for await (const c of req) chunks.push(c as Buffer)
          const headers = new Headers()
          for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v)
          const request = new Request(`http://${req.headers.host}${req.url}`, {
            method: req.method,
            headers,
            body: req.method === 'GET' || req.method === 'HEAD' ? undefined : Buffer.concat(chunks),
          })
          const response = await mod.default.fetch(request)
          res.statusCode = response.status
          response.headers.forEach((v, k) => res.setHeader(k, v))
          res.end(Buffer.from(await response.arrayBuffer()))
        } catch (err) {
          console.error('[api]', err)
          res.statusCode = 500
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ error: 'Server error.' }))
        }
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  // Make .env values (Stripe, Upstash, auth secret) visible to the dev API handlers.
  Object.assign(process.env, { ...loadEnv(mode, ROOT, ''), ...process.env })
  return {
    plugins: [react(), devApi()],
    build: {
      target: 'es2020',
      assetsInlineLimit: 0,
    },
  }
})
