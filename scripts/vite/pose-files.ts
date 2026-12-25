import { readFileSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import type { Plugin } from 'vite'

/**
 * Serves the pose tracker from this site, so the camera check never talks to another server.
 *
 * @mediapipe/pose is a set of plain scripts, WebAssembly and model files that load each other by
 * name at run time. They can't be bundled, so they are copied as they are into /pose/.
 */
const FILES = [
  'pose.js',
  'pose_landmark_full.tflite',
  'pose_solution_packed_assets.data',
  'pose_solution_packed_assets_loader.js',
  'pose_solution_simd_wasm_bin.js',
  'pose_solution_simd_wasm_bin.wasm',
  'pose_solution_wasm_bin.js',
  'pose_solution_wasm_bin.wasm',
  'pose_web.binarypb',
]
const TYPES: Record<string, string> = { js: 'text/javascript', wasm: 'application/wasm' }

export function poseFiles(): Plugin {
  const folder = dirname(createRequire(import.meta.url).resolve('@mediapipe/pose/package.json'))
  return {
    name: 'pose-files',
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const name = /^\/pose\/([\w.]+)/.exec(request.url ?? '')?.[1]
        if (!name || !FILES.includes(name)) return next()
        response.setHeader('Content-Type', TYPES[name.split('.').pop()!] ?? 'application/octet-stream')
        response.setHeader('Content-Length', statSync(join(folder, name)).size)
        response.end(readFileSync(join(folder, name)))
      })
    },
    generateBundle() {
      for (const name of FILES) this.emitFile({ type: 'asset', fileName: `pose/${name}`, source: readFileSync(join(folder, name)) })
    },
  }
}
