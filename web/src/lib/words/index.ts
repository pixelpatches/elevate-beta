// Small bits of wording shared by flows: lists of names and target names.
// Words only; the API sends every number.

/** "Mortgage", "Mortgage and Property Tax", "Mortgage, Geico and 2 more" (signed off, shared patterns). */
export function namesList(names: string[]): string {
  if (names.length <= 1) return names[0] ?? ''
  if (names.length === 2) return `${names[0]} and ${names[1]}`
  return `${names[0]}, ${names[1]} and ${names.length - 2} more`
}

/** Like namesList, but three names are all spelled out: "Mortgage, Geico and Xfinity" (board P5RemoveDone). */
export function fullNamesList(names: string[]): string {
  return names.length === 3 ? `${names[0]}, ${names[1]} and ${names[2]}` : namesList(names)
}

type Named = { name: string; slice_number: number; slice_count: number }

/** "Mortgage · slice 1 of 4" for a split bill's slice, else just the name. */
export function targetName(t: Named): string {
  return t.slice_count > 1 ? `${t.name} · slice ${t.slice_number} of ${t.slice_count}` : t.name
}

/** How a sentence starts about one target: "Slice 1" for a split bill's slice, else "Harmony". */
export function shortName(t: Named): string {
  return t.slice_count > 1 ? `Slice ${t.slice_number}` : t.name
}

/** How often a bill comes back: "Repeats monthly", "Repeats quarterly", "Repeats every 2 weeks". Empty for a one-time bill. */
export function repeatsWords(r: { unit?: 'week' | 'month' | 'year'; every?: number } | undefined): string {
  if (!r?.unit) return ''
  if ((r.every ?? 1) === 1) return `Repeats ${{ week: 'weekly', month: 'monthly', year: 'yearly' }[r.unit]}`
  if (r.unit === 'month' && r.every === 3) return 'Repeats quarterly'
  return `Repeats every ${r.every} ${r.unit}s`
}

/** A note as a title: "groceries I didn't log" reads "Groceries I didn't log". */
export const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)
