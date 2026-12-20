/// <reference types="vitest/config" />
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react-swc'
import { prerender } from './scripts/prerender'

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), 'VITE_'), ...process.env }

  return {
    plugins: [
      react(),
      // Writes per-route HTML (SEO tags, structured data, article content) and sitemap.xml.
      prerender({
        supabaseUrl: env.VITE_SUPABASE_URL,
        supabaseAnonKey: env.VITE_SUPABASE_ANON_KEY,
        strict: Boolean(process.env.CI),
      }),
    ],
    base: '/',
    server: { port: 8173 },
    build: { outDir: 'dist', assetsDir: 'assets', sourcemap: false },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      include: ['src/**/*.test.{ts,tsx}'],
    },
  }
})
