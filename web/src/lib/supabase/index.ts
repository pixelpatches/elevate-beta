// The one Supabase client in the browser. Used for sign-in and the session
// only: every write goes through the Go API, and reads come from the API too.
//
// Both values are public by design (RLS protects the data). Terraform sets
// them on Vercel; for local dev copy web/.env.example to web/.env.local.

import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

/** False when the env vars are missing (local dev without .env.local). */
export const supabaseConfigured = Boolean(url && key)

export const supabase = createClient(url ?? 'http://localhost:54321', key ?? 'not-configured', {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    // Implicit, not PKCE: a reset link asked for in the installed app opens in
    // Safari, which can't see the app's storage. PKCE would need the code
    // verifier saved there; implicit links work in any browser.
    flowType: 'implicit',
  },
})
