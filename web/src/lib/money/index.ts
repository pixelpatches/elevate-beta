// Money in the web app: read what people type, and show what the API sends.
// No money math here (CLAUDE.md): the API owns every rule. These helpers
// only convert between text and integer cents, never through floats.

const MINUS = '\u2212' // "−$60", the typographic minus the boards use

/**
 * Reads a typed amount as integer cents, or null when it isn't one.
 * Accepts "420", "420.5", "420.50", ".75", "$1,234.56" and spaces.
 * Refuses negatives, more than 2 decimals, letters, and amounts over
 * $10,000,000 (a typo guard; the API has its own limits).
 */
export function parseCents(text: string): number | null {
  const cleaned = text.replace(/[\s$,]/g, '')
  const match = /^(\d*)(?:\.(\d{0,2}))?$/.exec(cleaned)
  if (!match) return null
  const [, whole, frac = ''] = match
  if (whole === '' && frac === '') return null
  const dollars = whole === '' ? 0 : Number.parseInt(whole, 10)
  if (whole.length > 8 || dollars > 10_000_000) return null
  const cents = dollars * 100 + Number.parseInt(frac.padEnd(2, '0') || '0', 10)
  return cents > 10_000_000 * 100 ? null : cents
}

export type FormatCentsOptions = {
  /**
   * 'auto' (default) shows cents only when there are some ("$420", "$420.50").
   * 'always' shows them every time ("$420.00"), as on Target details.
   */
  cents?: 'auto' | 'always'
  /** Put a + in front of positive amounts ("+$186"). Negatives always get "−". */
  signed?: boolean
}

const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })

/** Shows integer cents as money: "$1,234", "$1,234.50", "−$60". Never rounds. */
export function formatCents(cents: number, { cents: show = 'auto', signed = false }: FormatCentsOptions = {}): string {
  if (!Number.isSafeInteger(cents)) throw new TypeError(`formatCents needs integer cents, got ${cents}`)
  const abs = Math.abs(cents)
  const dollars = Math.trunc(abs / 100)
  const rest = abs % 100
  let text = `$${whole.format(dollars)}`
  if (show === 'always' || rest !== 0) text += `.${String(rest).padStart(2, '0')}`
  if (cents < 0) return MINUS + text
  if (signed && cents > 0) return `+${text}`
  return text
}

/**
 * Shows a whole-dollar number the API already rounded (the `dollars`
 * objects: goals round up, saved rounds down): "$1,102".
 */
export function formatDollars(dollars: number, { signed = false }: { signed?: boolean } = {}): string {
  if (!Number.isSafeInteger(dollars)) throw new TypeError(`formatDollars needs whole dollars, got ${dollars}`)
  const text = `$${whole.format(Math.abs(dollars))}`
  if (dollars < 0) return MINUS + text
  if (signed && dollars > 0) return `+${text}`
  return text
}

/** Turns cents back into what the amount field shows while editing ("420", "420.50"). */
export function centsToInput(cents: number): string {
  const rest = cents % 100
  const dollars = Math.trunc(cents / 100)
  return rest === 0 ? String(dollars) : `${dollars}.${String(rest).padStart(2, '0')}`
}

/**
 * Adds up typed amounts (integer cents) for a form's running total:
 * "Allocated $186 of $420" and "$234 left to allocate" answer at once while
 * people type. Form totals only, never a money rule; the API checks the
 * split again before anything is saved.
 */
export function sumCents(amounts: ReadonlyArray<number | null>): number {
  let total = 0
  for (const a of amounts) if (a !== null) total += a
  return total
}
