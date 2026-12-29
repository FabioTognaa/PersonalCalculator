import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'

/** Genera sw.js con l'elenco dei file: la versione cambia solo se cambia il contenuto. */
function serviceWorker(): Plugin {
  return {
    name: 'service-worker',
    apply: 'build',
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const template = readFileSync('scripts/sw.js', 'utf8')
        const hash = createHash('sha256').update(template)
        const files: string[] = []
        for (const [name, f] of Object.entries(bundle)) { files.push(name); hash.update(f.type === 'chunk' ? f.code : f.source) }
        for (const name of readdirSync('public')) { files.push(name); hash.update(readFileSync('public/' + name)) }
        const list = ['./', ...files.filter(f => f !== 'index.html').map(f => './' + f)]
        this.emitFile({
          type: 'asset', fileName: 'sw.js',
          source: template.replace('__VERSION__', hash.digest('hex').slice(0, 12)).replace('__FILES__', JSON.stringify(list)),
        })
      },
    },
  }
}

export default defineConfig({ base: './', build: { target: 'es2022', modulePreload: false }, plugins: [serviceWorker()] })
