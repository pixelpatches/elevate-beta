// Checks that every theme in src/index.css keeps text readable:
// each `--x` / `--x-foreground` pair, and foreground/muted-foreground on the
// page and card backgrounds, must reach WCAG AA 4.5:1.
//
// The outline of tappable things (--input, --ring) must reach 3:1 on the
// surfaces it sits on (WCAG 1.4.11).
//
// It also simulates deuteranomaly (Machado et al. 2009, severity 0.6) and
// checks the main status colors stay at least ΔE 30 (CIE76, in CIELAB) apart.
//
// Run: npm run test:contrast (CI runs it). No dependencies.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const MIN = 4.5
const MIN_OUTLINE = 3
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

function linearRgb(hex) {
  const m = hex.match(/^#([0-9a-f]{6})$/i)
  if (!m) throw new Error(`Only #rrggbb colors are supported, got ${hex}`)
  return [0, 2, 4].map((i) => {
    const c = parseInt(m[1].slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
}

function luminance(hex) {
  const [r, g, b] = linearRgb(hex)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

// Machado, Oliveira & Fernandes (2009), deuteranomaly at severity 0.6,
// applied to linear RGB.
const DEUTERANOMALY_06 = [
  [0.547494, 0.607765, -0.155259],
  [0.181692, 0.781742, 0.036566],
  [-0.01041, 0.027275, 0.983136],
]

function simulate(matrix, rgb) {
  return matrix.map((row) => Math.min(1, Math.max(0, row[0] * rgb[0] + row[1] * rgb[1] + row[2] * rgb[2])))
}

// Linear sRGB -> CIELAB (D65).
function lab([r, g, b]) {
  const x = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047
  const y = 0.2126729 * r + 0.7151522 * g + 0.072175 * b
  const z = (0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883
  const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116)
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))]
}

function deltaE(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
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
    ['background', 'soft-foreground'],
    ['card', 'soft-foreground'],
    ['card', 'funded-soft'],
    ['card', 'attention'],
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

// Outline = you can tap it or type in it, so it has to be visible.
for (const [theme, vars] of themes) {
  for (const outline of ['input', 'ring']) {
    for (const bg of ['background', 'card', 'muted']) {
      const ratio = contrast(resolve(vars, bg), resolve(vars, outline))
      const ok = ratio >= MIN_OUTLINE
      if (!ok) failures++
      console.log(`${ok ? 'ok  ' : 'FAIL'} ${theme}: ${outline} outline on ${bg} = ${ratio.toFixed(2)}:1`)
    }
  }
}

// Status colors must stay apart for deuteranomaly. Attention is text and
// countdowns only, never a fill next to progress, so that pair is exempt.
const STATUS = ['progress', 'funded', 'needed', 'attention']
const MIN_DELTA_E = 30
const EXEMPT = new Set(['progress|attention'])
for (const [theme, vars] of themes) {
  for (let i = 0; i < STATUS.length; i++) {
    for (let j = i + 1; j < STATUS.length; j++) {
      const [a, b] = [STATUS[i], STATUS[j]]
      const sim = (name) => lab(simulate(DEUTERANOMALY_06, linearRgb(resolve(vars, name))))
      const d = deltaE(sim(a), sim(b))
      const exempt = EXEMPT.has(`${a}|${b}`)
      const ok = exempt || d >= MIN_DELTA_E
      if (!ok) failures++
      console.log(`${ok ? 'ok  ' : 'FAIL'} ${theme}: deuteranomaly ${a} vs ${b} = ΔE ${d.toFixed(1)}${exempt ? ' (exempt: text only)' : ''}`)
    }
  }
}

if (failures > 0) {
  console.error(`\n${failures} check(s) failed`)
  process.exit(1)
}
