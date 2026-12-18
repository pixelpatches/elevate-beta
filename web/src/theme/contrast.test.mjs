// Checks that every theme in src/index.css keeps text readable:
// each `--x` / `--x-foreground` pair, and foreground/muted-foreground on the
// page and card backgrounds, must reach WCAG AA 4.5:1.
//
// Run: npm run test:contrast (CI runs it). No dependencies.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const MIN = 4.5
const css = readFileSync(fileURLToPath(new URL('../index.css', import.meta.url)), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '')

// Collect theme blocks: selectors containing [data-theme='name'].
const themes = new Map()
for (const m of css.matchAll(/([^{}]*\[data-theme=['"]([\w-]+)['"]\][^{}]*)\{([^}]*)\}/g)) {
  const vars = {}
  for (const v of m[3].matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)) vars[v[1]] = v[2].trim()
  themes.set(m[2], vars)
}
if (themes.size === 0) throw new Error('No [data-theme] blocks found in index.css')

function resolve(vars, name, depth = 0) {
  const value = vars[name]
  if (value === undefined) return undefined
  const ref = value.match(/^var\(--([\w-]+)\)$/)
  return ref && depth < 5 ? resolve(vars, ref[1], depth + 1) : value
}

function luminance(hex) {
  const m = hex.match(/^#([0-9a-f]{6})$/i)
  if (!m) throw new Error(`Only #rrggbb colors are supported, got ${hex}`)
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(m[1].slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

let failures = 0

// Every theme must define every variable the default (first) theme defines.
const [defaultName, defaultVars] = themes.entries().next().value
for (const [theme, vars] of themes) {
  for (const key of Object.keys(defaultVars)) {
    if (!(key in vars)) {
      failures++
      console.log(`FAIL ${theme}: --${key} is missing (defined in ${defaultName})`)
    }
  }
}

for (const [theme, vars] of themes) {
  const pairs = Object.keys(vars)
    .filter((k) => k.endsWith('-foreground') && vars[k.replace(/-foreground$/, '')] !== undefined)
    .map((k) => [k.replace(/-foreground$/, ''), k])
  pairs.push(
    ['background', 'foreground'],
    ['background', 'muted-foreground'],
    ['card', 'muted-foreground'],
  )
  for (const [bg, fg] of pairs) {
    const ratio = contrast(resolve(vars, bg), resolve(vars, fg))
    const ok = ratio >= MIN
    if (!ok) failures++
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${theme}: ${fg} on ${bg} = ${ratio.toFixed(2)}:1`)
  }
}

if (failures > 0) {
  console.error(`\n${failures} pair(s) below ${MIN}:1`)
  process.exit(1)
}
