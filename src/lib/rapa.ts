/*
 * Rapa price maths shown to the guest. The database recomputes everything
 * from its own settings when the order is saved: these figures are only a
 * preview and can never change what is charged.
 */

export type RapaOptionGroup = {
  id: string
  label_fr: string
  label_en: string
  choices: string[]
}

export function clampQuantity(qty: number, max: number): number {
  if (!Number.isFinite(qty)) return 1
  return Math.min(Math.max(1, Math.floor(qty)), Math.max(1, max))
}

export function rapaTotal(unitPrice: number, qty: number): number {
  return unitPrice * qty
}

/** 12000 → "12 000 FCFA" (French thin spaces, as written in Cameroon). */
export function formatFcfa(amount: number): string {
  return `${new Intl.NumberFormat('fr-FR').format(amount).replace(/ | /g, ' ')} FCFA`
}

/** 656952779 → "656 95 27 79"; other lengths are grouped by three. */
export function formatPayNumber(num: string): string {
  const d = num.replace(/\D/g, '')
  if (d.length === 9) return `${d.slice(0, 3)} ${d.slice(3, 5)} ${d.slice(5, 7)} ${d.slice(7)}`
  return d.replace(/(\d{3})(?=\d)/g, '$1 ')
}

/** Groups with at least one choice; empty ones are ignored by the database too. */
export function activeOptionGroups(groups: unknown): RapaOptionGroup[] {
  if (!Array.isArray(groups)) return []
  return groups.filter(
    (g): g is RapaOptionGroup =>
      !!g &&
      typeof g === 'object' &&
      typeof (g as RapaOptionGroup).id === 'string' &&
      Array.isArray((g as RapaOptionGroup).choices) &&
      (g as RapaOptionGroup).choices.length > 0,
  )
}

/** True when every option group has a valid choice. */
export function optionsComplete(groups: RapaOptionGroup[], chosen: Record<string, string>) {
  return groups.every((g) => g.choices.includes(chosen[g.id] ?? ''))
}
