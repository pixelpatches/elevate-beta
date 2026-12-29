// Fails when ds-site/llms.txt, the map AI agents read first, misses a piece
// the design system exports. An agent can't reuse a component it never hears
// about, so it would rebuild it.
//
// Run: npm run check:agent-docs. No dependencies.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const read = (p) => readFileSync(fileURLToPath(new URL(p, import.meta.url)), 'utf8')
const guide = read('../ds-site/llms.txt')

// Names in `export { A, type B } from '...'`: types and small helpers don't need a line.
const helpers = new Set(['cx', 'iconNames', 'haptic', 'hapticsEnabled', 'setHapticsEnabled'])
const names = [...read('../src/ds/index.ts').matchAll(/^export \{([^}]+)\}/gm)]
  .flatMap((m) => m[1].split(','))
  .map((n) => n.trim())
  .filter((n) => n && !n.startsWith('type ') && !helpers.has(n))

if (names.length === 0) throw new Error('No exports found in src/ds/index.ts')
const missing = names.filter((n) => !new RegExp(`\\b${n}\\b`).test(guide))
if (missing.length > 0) {
  console.error(`::error::web/ds-site/llms.txt is missing: ${missing.join(', ')}. Add each with its main props.`)
  process.exit(1)
}
console.log(`llms.txt covers all ${names.length} design system exports.`)
