import { useEffect, useState } from 'react'
import { api } from '../api/client'
import { DEFAULT_SIZE_ORDER } from '../utils/sizes'

/** The admin's own Catálogo → Tallas order (size_options) — starts at the
 * same default compareSizes falls back to, so sizes already sort correctly
 * on first paint in the common case (nobody's reordered yet), and catches
 * up to whatever the admin's actually set shortly after this resolves. */
export function useSizeOrder(): string[] {
  const [order, setOrder] = useState<string[]>(DEFAULT_SIZE_ORDER)

  useEffect(() => {
    api
      .getSizeOptions()
      .then((options) => {
        if (options.length > 0) setOrder(options.map((o) => o.name))
      })
      .catch(() => {})
  }, [])

  return order
}
