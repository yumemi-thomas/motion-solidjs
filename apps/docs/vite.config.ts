import path from 'node:path'
import { defineConfig } from 'vite'
import { tanstackStart } from '@tanstack/solid-start/plugin/vite'
import { nitro } from 'nitro/vite'
import viteSolid from 'vite-plugin-solid'
import tailwindcss from '@tailwindcss/vite'
import mdx from '@mdx-js/rollup'
import rehypeShiki from '@shikijs/rehype'
import remarkGfm from 'remark-gfm'

// Alias `motion-solidjs` to source so vite-plugin-solid transforms its JSX
// (the shipped dist is unbundled; aliasing source keeps local docs in sync). `@` resolves the
// source-internal self-references like `from '@/features'`.
const motionSolidSrc = path.resolve(import.meta.dirname, '../../packages/solid/src')

export default defineConfig({
  server: {
    port: 3000,
  },
  resolve: {
    alias: {
      'motion-solidjs': path.join(motionSolidSrc, 'index.ts'),
      '@': motionSolidSrc,
      '~': path.resolve(import.meta.dirname, 'src'),
    },
  },
  optimizeDeps: {
    exclude: ['motion-solidjs'],
  },
  ssr: {
    noExternal: ['motion-solidjs', 'flubber'],
  },
  plugins: [
    tailwindcss(),
    // Preserve MDX as JSX so the Solid compiler can generate matching SSR and
    // hydration code for it. The automatic MDX runtime creates DOM dynamically,
    // which does not carry Solid's compile-time hydration keys.
    {
      enforce: 'pre',
      ...mdx({
        jsx: true,
        providerImportSource: '~/docs/mdx-runtime',
        remarkPlugins: [remarkGfm],
        rehypePlugins: [
          [
            rehypeShiki,
            {
              theme: 'github-light',
              defaultLanguage: 'tsx',
              fallbackLanguage: 'tsx',
            },
          ],
        ],
      }),
    },
    tanstackStart(),
    nitro(),
    // Nitro marks every client chunk as an entry. TanStack Start's manifest has
    // one real client entry (`assets/index-*`), so normalize the remaining flags.
    {
      name: 'normalize-nitro-client-entries',
      enforce: 'pre',
      generateBundle(_options, bundle) {
        if (this.environment.name !== 'client') return
        for (const entry of Object.values(bundle)) {
          if (
            entry.type === 'chunk' &&
            entry.isEntry &&
            !entry.fileName.startsWith('assets/index-')
          ) {
            entry.isEntry = false
          }
        }
      },
    },
    viteSolid({ ssr: true, extensions: ['.mdx'] }),
  ],
})
