// Same fixed size range the admin's VariantsEditor offers — "Unitalla"
// included since caps/one-size items use it for real. Anything outside
// this set (shouldn't happen) sorts after, alphabetically.
const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'Unitalla']

export function compareSizes(a: string, b: string): number {
  const ia = SIZE_ORDER.indexOf(a)
  const ib = SIZE_ORDER.indexOf(b)
  if (ia === -1 && ib === -1) return a.localeCompare(b)
  if (ia === -1) return 1
  if (ib === -1) return -1
  return ia - ib
}
