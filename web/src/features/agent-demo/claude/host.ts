// Talks to the chat app around the card: MCP Apps, JSON-RPC over postMessage
// (https://github.com/modelcontextprotocol/ext-apps). Only the few messages
// this card needs, so it takes no SDK.

type Json = Record<string, unknown>
type Message = { jsonrpc: '2.0'; id?: number | string; method?: string; params?: Json; result?: Json; error?: { message: string } }
export type ToolResult = { isError?: boolean; content?: { type: string; text?: string }[]; structuredContent?: Json }

export type Host = {
  /** What the tool that opened this card answered. */
  opened: Promise<ToolResult>
  /** What this card saved last time, if the chat app keeps such things. */
  saved: unknown
  canMessage: boolean
  callTool: (name: string, args: Json) => Promise<Json>
  /** Tells the AI what happened here. It reads it on its next turn. */
  tell: (text: string) => Promise<void>
  /** Sends a message in the person's name. */
  say: (text: string) => Promise<void>
  save: (state: Json) => void
}

export async function connect(): Promise<Host> {
  const waiting = new Map<number | string, { resolve: (r: Json) => void; reject: (e: Error) => void }>()
  let nextId = 1
  const post = (m: Omit<Message, 'jsonrpc'>) => window.parent.postMessage({ jsonrpc: '2.0', ...m }, '*')
  const ask = (method: string, params: Json) =>
    new Promise<Json>((resolve, reject) => {
      const id = nextId++
      waiting.set(id, { resolve, reject })
      post({ id, method, params })
    })

  let open: (r: ToolResult) => void
  const opened = new Promise<ToolResult>((resolve) => (open = resolve))

  window.addEventListener('message', (e: MessageEvent<Message>) => {
    const m = e.data
    if (e.source !== window.parent || m?.jsonrpc !== '2.0') return
    if (m.method === undefined) {
      const w = m.id === undefined ? undefined : waiting.get(m.id)
      if (!w) return
      waiting.delete(m.id!)
      if (m.error) w.reject(new Error(m.error.message))
      else w.resolve(m.result ?? {})
    } else if (m.method === 'ui/notifications/tool-result') {
      open(m.params as ToolResult)
    } else if (m.method === 'ui/notifications/tool-cancelled') {
      open({ isError: true })
    } else if (m.id !== undefined) {
      // ping and ui/resource-teardown: nothing to clean up.
      if (m.method === 'ping' || m.method === 'ui/resource-teardown') post({ id: m.id, result: {} })
      else post({ id: m.id, error: { code: -32601, message: 'Method not found' } as Message['error'] })
    }
  })

  const hello = await ask('ui/initialize', {
    protocolVersion: '2026-01-26',
    appInfo: { name: 'elevate-suggestion', version: '1.0.0' },
    appCapabilities: { availableDisplayModes: ['inline'] },
  })
  const can = (hello.hostCapabilities ?? {}) as { message?: Json; viewState?: { readOnly?: boolean } }
  post({ method: 'ui/notifications/initialized', params: {} })

  // The chat app makes the frame as tall as the card says it is.
  let sent = ''
  const measure = () => {
    const { width, height } = document.documentElement.getBoundingClientRect()
    const size = { width: Math.ceil(width), height: Math.ceil(height) }
    if (sent === JSON.stringify(size)) return
    sent = JSON.stringify(size)
    post({ method: 'ui/notifications/size-changed', params: size })
  }
  new ResizeObserver(measure).observe(document.documentElement)
  measure()

  return {
    opened,
    saved: (hello.hostContext as { viewState?: unknown } | undefined)?.viewState ?? undefined,
    canMessage: Boolean(can.message),
    callTool: async (name, args) => {
      const r = (await ask('tools/call', { name, arguments: args })) as ToolResult
      if (r.isError || !r.structuredContent) throw new Error(r.content?.find((c) => c.text)?.text ?? 'Try again.')
      return r.structuredContent
    },
    tell: async (text) => void (await ask('ui/update-model-context', { content: [{ type: 'text', text }] })),
    say: async (text) => {
      if ((await ask('ui/message', { role: 'user', content: [{ type: 'text', text }] })).isError) throw new Error('Not sent.')
    },
    save: (state) => {
      if (can.viewState && !can.viewState.readOnly) ask('ui/set-view-state', { state }).catch(() => {})
    },
  }
}
