// Writes ds-site/tokens.json: the design tokens in W3C DTCG format
// (https://www.designtokens.org/tr/drafts/format/), read from src/index.css.
// index.css stays the single source of truth; this file is what agents,
// Storybook and design tools read. CI fails if it is out of date.
//
// Run: npm run tokens. No dependencies.
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const here = (p) => fileURLToPath(new URL(p, import.meta.url))
const raw = readFileSync(here('../src/index.css'), 'utf8')

// Pull `--name: value; /* comment */` lines out of one CSS block.
function vars(block) {
  const out = []
  for (const line of block.split('\n')) {
    const m = line.match(/^\s*--([\w-]+)\s*:\s*([^;]+);\s*(?:\/\*\s*(.*?)\s*\*\/)?/)
    if (m && !m[1].endsWith('*')) out.push({ name: m[1], value: m[2].trim(), note: m[3] })
  }
  return out
}

function block(selectorRe) {
  const m = raw.match(selectorRe)
  if (!m) throw new Error(`Block not found: ${selectorRe}`)
  return m[1]
}

const theme = vars(block(/:root,\s*\[data-theme='default'\]\s*\{([\s\S]*?)\n\}/))
const scale = vars(block(/@theme\s*\{([\s\S]*?)\n\}/))
const mapping = vars(block(/@theme inline\s*\{([\s\S]*?)\n\}/))

const byName = Object.fromEntries(theme.map((v) => [v.name, v]))
const ref = (value) => {
  const r = value.match(/^var\(--([\w-]+)\)$/)
  return r ? `{color.${r[1]}}` : value
}

const tokens = {
  $description:
    'Elevate design tokens (DTCG). Generated from web/src/index.css by web/scripts/build-tokens.mjs. Do not edit by hand.',
  color: {},
  radius: {},
  font: {},
  fontSize: {},
  easing: {},
}

for (const v of theme) {
  if (v.name === 'radius') continue
  if (!/^#|^var\(|^rgb\(/.test(v.value)) continue
  tokens.color[v.name] = {
    $type: 'color',
    $value: ref(v.value),
    $extensions: { 'elevate.tailwind': [`bg-${v.name}`, `text-${v.name}`, `border-${v.name}`] },
  }
  if (v.note) tokens.color[v.name].$description = v.note
}

// Radius scale: --radius-x is var(--radius) or calc(var(--radius) +/- Npx).
const basePx = parseFloat(byName.radius.value) * 16
for (const v of mapping.filter((m) => m.name.startsWith('radius-'))) {
  const m = v.value.match(/calc\(var\(--radius\)\s*([+-])\s*(\d+)px\)/)
  const px = m ? basePx + (m[1] === '+' ? 1 : -1) * Number(m[2]) : basePx
  const key = v.name.slice(7)
  tokens.radius[key] = { $type: 'dimension', $value: `${px}px`, $extensions: { 'elevate.tailwind': `rounded-${key}` } }
  if (v.note) tokens.radius[key].$description = v.note
}

for (const v of scale) {
  if (v.name.startsWith('font-')) {
    tokens.font[v.name.slice(5)] = {
      $type: 'fontFamily',
      $value: v.value.split(',').map((f) => f.trim().replace(/^'|'$/g, '')),
    }
  } else if (v.name.startsWith('text-') && !v.name.includes('--')) {
    const key = v.name.slice(5)
    const lh = scale.find((s) => s.name === `${v.name}--line-height`)
    tokens.fontSize[key] = {
      $type: 'dimension',
      $value: v.value,
      $extensions: { 'elevate.lineHeight': Number(lh?.value), 'elevate.tailwind': `text-${key}` },
    }
    if (v.note) tokens.fontSize[key].$description = v.note
  } else if (v.name.startsWith('ease-')) {
    const n = v.value.match(/cubic-bezier\(([^)]+)\)/)
    tokens.easing[v.name.slice(5)] = {
      $type: 'cubicBezier',
      $value: n ? n[1].split(',').map(Number) : v.value,
    }
    if (v.note) tokens.easing[v.name.slice(5)].$description = v.note
  }
}

if (!byName.background) throw new Error('Theme block has no --background')
writeFileSync(here('../ds-site/tokens.json'), JSON.stringify(tokens, null, 2) + '\n')
console.log(`ds-site/tokens.json: ${Object.keys(tokens.color).length} colors, ${Object.keys(tokens.fontSize).length} sizes`)
