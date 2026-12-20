import { api, unwrap, type Schemas } from './client'

export type Home = Schemas['Home']
export type HomeCard = Schemas['Card']

/**
 * Remember, for the whole household, that the first-win screen was shown
 * (D113), so the other phone doesn't show it again.
 */
export function markFirstWinSeen() {
  return unwrap(api.POST('/api/household/first-win-seen'))
}
