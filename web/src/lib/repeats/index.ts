// How often a bill can repeat: the choices people pick from, and the API's way
// of saying them. Used when adding and when editing a target.

type Repeats = { unit: 'week' | 'month' | 'year'; every: number }

export type RepeatsChoice = 'once' | 'weekly' | 'monthly' | 'quarterly' | 'yearly'

export const repeatsChoices: { value: RepeatsChoice; label: string }[] = [
  { value: 'once', label: 'Just once' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'yearly', label: 'Yearly' },
]

/** The API's repeats for a choice. Quarterly is every 3 months; Just once sends none. */
export function repeatsFor(choice: RepeatsChoice): Repeats | undefined {
  switch (choice) {
    case 'weekly':
      return { unit: 'week', every: 1 }
    case 'monthly':
      return { unit: 'month', every: 1 }
    case 'quarterly':
      return { unit: 'month', every: 3 }
    case 'yearly':
      return { unit: 'year', every: 1 }
    default:
      return undefined
  }
}

/** The choice that says the same as the API's repeats; none for "every 2 weeks", which the app can't pick. */
export const choiceFor = (r: { unit?: string; every?: number } | undefined): RepeatsChoice | undefined =>
  repeatsChoices.map((c) => c.value).find((c) => repeatsFor(c)?.unit === r?.unit && repeatsFor(c)?.every === (r?.unit ? (r.every ?? 1) : undefined))
