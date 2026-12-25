import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin, ResolvedConfig } from 'vite'

/** Big files, kept when they are first used instead of all at once. */
const ON_USE = /^(demos|models|pose)\//
/** Only ever downloaded on purpose. */
const NEVER = /\.gif$|^sw\.js$/

const sumOf = (content: Buffer | string) => createHash('sha256').update(content).digest('hex').slice(0, 10)

/** Writes sw.js after a build, with a list of every file the site has. See src/offline/worker.js. */
export function offline(): Plugin {
  let config: ResolvedConfig
  return {
    name: 'offline',
    apply: 'build',
    configResolved(resolved) {
      config = resolved
    },
    closeBundle() {
      const folder = join(config.root, config.build.outDir)
      const app: Record<string, string> = {}
      const media: Record<string, string> = {}
      const paths = readdirSync(folder, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => join(entry.parentPath, entry.name).slice(folder.length + 1).replaceAll('\\', '/'))
        .filter((path) => !NEVER.test(path))
        .sort()
      for (const path of paths) (ON_USE.test(path) ? media : app)[path] = sumOf(readFileSync(join(folder, path)))
      const worker = readFileSync(join(config.root, 'src/offline/worker.js'), 'utf8')
        .replace("'__APP__'", JSON.stringify(app))
        .replace("'__MEDIA__'", JSON.stringify(media))
        .replace('__VERSION__', sumOf(JSON.stringify(app)))
      writeFileSync(join(folder, 'sw.js'), worker)
    },
  }
}
