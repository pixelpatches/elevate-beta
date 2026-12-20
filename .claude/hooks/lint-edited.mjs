// Claude Code hook (PostToolUse): lints a web file right after it's edited,
// so boundary and token mistakes show up at once instead of in CI.
// Fast on purpose: one file, no type check, no tests.
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd()
const input = JSON.parse(readFileSync(0, 'utf8'))
const file = input.tool_input?.file_path
if (!file || !/\.(ts|tsx)$/.test(file)) process.exit(0)

const web = join(root, 'web')
const rel = relative(web, file)
const oxlint = join(web, 'node_modules/.bin/oxlint')
if (rel.startsWith('..') || !existsSync(oxlint)) process.exit(0) // not a web file, or deps not installed

const result = spawnSync(oxlint, [rel], { cwd: web, encoding: 'utf8' })
if (result.status !== 0) {
  // Exit code 2 shows stderr to Claude so it fixes the problem.
  process.stderr.write(`oxlint found problems in ${rel}:\n${result.stdout}${result.stderr}`)
  process.exit(2)
}
