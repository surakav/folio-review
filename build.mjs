import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { extname, join } from 'node:path'

const publicDir = 'public/static'
const entry = 'dist/server/index.mjs'
const assetTypes = new Set(['.html', '.css', '.js', '.webp', '.jpg', '.woff2', '.txt'])
const staticFiles = {}

for (const file of readdirSync(publicDir, { withFileTypes: true })) {
  const ext = extname(file.name)
  if (!file.isFile() || file.name.startsWith('.') || !assetTypes.has(ext)) continue
  const path = join(publicDir, file.name)
  if (ext === '.js') execFileSync(process.execPath, ['--check', path])
  staticFiles['/' + file.name] = readFileSync(path).toString('base64')
}

mkdirSync('dist/server', { recursive: true })
writeFileSync(entry, 'const files = ' + JSON.stringify(staticFiles) + ';\n' + readFileSync('worker.mjs', 'utf8'))
execFileSync(process.execPath, ['--check', entry])
