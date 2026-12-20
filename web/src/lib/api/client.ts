// The typed client for the Go API. Types come from api/openapi.yaml
// (`npm run api:types` writes schema.d.ts; CI checks it's current).
// Features call this from TanStack Query hooks, never fetch() directly.

import createClient, { type Middleware } from 'openapi-fetch'
import { getAccessToken } from '../auth'
import type { components, paths } from './schema'

export type Schemas = components['schemas']

/** An error the API returned. `message` is written to be shown as is. */
export class ApiError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

const withAuth: Middleware = {
  async onRequest({ request }) {
    const token = await getAccessToken()
    if (token) request.headers.set('Authorization', `Bearer ${token}`)
    return request
  },
}

// Paths in the spec already start with /api, and the API shares the app's
// origin (vercel.json in prod, Vite's proxy in dev).
export const api = createClient<paths>({ baseUrl: globalThis.location?.origin ?? '' })
api.use(withAuth)

type ErrorBody = { error?: { code?: string; message?: string } }

/**
 * Turns an openapi-fetch result into data or a thrown ApiError, the shape
 * TanStack Query expects. A network failure throws ApiError status 0.
 */
export async function unwrap<T>(
  call: Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<T> {
  let result: Awaited<typeof call>
  try {
    result = await call
  } catch {
    throw new ApiError(0, 'network', "We couldn't reach Elevate. Check your connection and try again.")
  }
  if (result.error !== undefined || !result.response.ok) {
    const body = (result.error ?? {}) as ErrorBody
    throw new ApiError(
      result.response.status,
      body.error?.code ?? 'internal',
      body.error?.message ?? 'Something went wrong on our side. Try again in a moment.',
    )
  }
  return result.data as T
}
