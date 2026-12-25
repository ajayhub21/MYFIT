/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { offline } from './scripts/vite/offline.ts'
import { poseFiles } from './scripts/vite/pose-files.ts'

// GitHub Pages serves this project site from /MYFIT/.
// `vite preview` also reports command "serve", so check isPreview to mirror production paths.
export default defineConfig(({ command, isPreview }) => ({
  plugins: [react(), poseFiles(), offline()],
  base: command === 'serve' && !isPreview ? '/' : '/MYFIT/',
  server: { port: 3000 },
  build: { target: 'es2022', cssMinify: true, assetsInlineLimit: 2048 },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    // Newer Node versions have an empty localStorage of their own that hides the one from jsdom.
    execArgv: ['--no-experimental-webstorage'],
  },
}))
