import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build as esbuild } from 'esbuild'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import manifest from './src/manifest'

const rootDir = path.dirname(fileURLToPath(import.meta.url))

const extensionScripts = [
  { entry: 'src/background.ts', outfile: 'background.js', format: 'esm' as const },
  { entry: 'src/content-script.ts', outfile: 'content-script.js', format: 'iife' as const },
  { entry: 'src/inject.ts', outfile: 'inject.js', format: 'iife' as const },
]

function extensionBundlePlugin(): Plugin {
  return {
    name: 'extension-bundle',
    async closeBundle() {
      const distDir = path.resolve(rootDir, 'dist')
      await mkdir(distDir, { recursive: true })

      await Promise.all(
        extensionScripts.map((script) =>
          esbuild({
            entryPoints: [path.resolve(rootDir, script.entry)],
            bundle: true,
            format: script.format,
            platform: 'browser',
            target: ['chrome120', 'edge120'],
            outfile: path.join(distDir, script.outfile),
            sourcemap: false,
            legalComments: 'none',
          }),
        ),
      )

      await writeFile(path.join(distDir, 'manifest.json'), JSON.stringify(manifest, null, 2))
    },
  }
}

export default defineConfig({
  plugins: [react(), extensionBundlePlugin()],
  build: {
    rollupOptions: {
      input: {
        main: path.resolve(rootDir, 'index.html'),
        connect: path.resolve(rootDir, 'connect.html'),
        notification: path.resolve(rootDir, 'notification.html'),
        test: path.resolve(rootDir, 'test.html'),
      },
    },
  },
})
