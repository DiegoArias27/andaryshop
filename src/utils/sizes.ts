// Default order, used until the admin's own Catálogo → Tallas list loads
// (see useSizeOrder) — also its seeded order (src/db/migrations/
// 029_add_size_options.sql in the backend), so sizes still sort correctly
// from the very first paint in the common case where nobody's reordered it.
// Anything outside the given order (shouldn't happen) sorts after,
// alphabetically.
export const DEFAULT_SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'Unitalla']

export function compareSizes(a: string, b: string, order: string[] = DEFAULT_SIZE_ORDER): number {
  const ia = order.indexOf(a)
  const ib = order.indexOf(b)
  if (ia === -1 && ib === -1) return a.localeCompare(b)
  if (ia === -1) return 1
  if (ib === -1) return -1
  return ia - ib
}
