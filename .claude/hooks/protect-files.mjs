// Claude Code hook (PreToolUse): asks before editing a protected file.
//
// The list lives in .github/protected-paths.txt, shared with the CI job that
// blocks those changes until the "protected-approved" label is added. This
// hook is the early warning; CI is the real gate.
import { readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd()
const input = JSON.parse(readFileSync(0, 'utf8'))
const file = input.tool_input?.file_path ?? input.tool_input?.notebook_path
if (!file) process.exit(0)

const path = relative(root, file).split('\\').join('/')
const prefixes = readFileSync(join(root, '.github/protected-paths.txt'), 'utf8')
  .split('\n')
  .map((line) => line.trim())
  .filter((line) => line && !line.startsWith('#'))

const hit = prefixes.find((prefix) => path.startsWith(prefix))
if (hit) {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'ask',
        permissionDecisionReason: `${path} is protected (${hit} in .github/protected-paths.txt). Changes need Valmé's OK and the protected-approved label on the PR.`,
      },
    }),
  )
}
