// Small bits of wording shared by flows: lists of names and target names.
// Words only; the API sends every number.

/** "Mortgage", "Mortgage and Property Tax", "Mortgage, Geico and 2 more" (signed off, shared patterns). */
export function namesList(names: string[]): string {
  if (names.length <= 1) return names[0] ?? ''
  if (names.length === 2) return `${names[0]} and ${names[1]}`
  return `${names[0]}, ${names[1]} and ${names.length - 2} more`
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
