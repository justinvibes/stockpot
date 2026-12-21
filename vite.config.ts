import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { cpSync, existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

// Serve ./data in dev and copy it into the build, so the app can read deals without GitHub.
function dataFolder(): Plugin {
  const dir = resolve(import.meta.dirname, 'data')
  return {
    name: 'stockpot-data',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const m = req.url?.match(/\/data\/([\w-]+\.json)/)
        if (!m) return next()
        const file = resolve(dir, m[1])
        if (!existsSync(file)) { res.statusCode = 404; return res.end() }
        res.setHeader('Content-Type', 'application/json')
        res.end(readFileSync(file))
      })
    },
    closeBundle() {
      if (existsSync(dir)) cpSync(dir, resolve(import.meta.dirname, 'dist/data'), { recursive: true })
    },
  }
}

// On GitHub Pages the site lives at /<repo>/; STOCKPOT_BASE is set by the deploy workflow.
export default defineConfig({
  base: process.env.STOCKPOT_BASE ?? '/',
  plugins: [react(), dataFolder()],
})
