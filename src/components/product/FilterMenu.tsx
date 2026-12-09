import { useEffect, useRef, useState } from 'react'

interface FilterGroup {
  label: string
  /** The group's category slug, passed back through onToggle so a checked
   * box can be saved as that category's size preference — omit for a
   * group that isn't a real category (onToggle then gets no slug). */
  slug?: string
  options: string[]
}

interface FilterMenuProps {
  label: string
  /** Flat list of checkboxes — used for simple filters (e.g. Marca). */
  options?: string[]
  /** Sections of checkboxes with their own sub-heading (e.g. Talla split by
   * category) — takes priority over `options` when both are given. */
  groups?: FilterGroup[]
  selected: string[]
  onToggle: (value: string, groupSlug?: string) => void
}

export default function FilterMenu({ label, options, groups, selected, onToggle }: FilterMenuProps) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function handleClickOutside(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [open])

  useEffect(() => {
    if (!open) return
    // Scroll events don't bubble, so a capture-phase listener on window is
    // what catches one fired on any scrollable ancestor (the page itself, or
    // some wrapper div) — scrolling the panel's own list (Marca/Talla can
    // overflow, see .filter-menu__panel) is excluded so just browsing that
    // list doesn't close it.
    function handleScroll(e: Event) {
      if (wrapRef.current && wrapRef.current.contains(e.target as Node)) return
      setOpen(false)
    }
    window.addEventListener('scroll', handleScroll, { capture: true, passive: true })
    return () => window.removeEventListener('scroll', handleScroll, true)
  }, [open])

  const hasGroups = !!groups && groups.length > 0
  if (!hasGroups && (!options || options.length === 0)) return null

  return (
    <div className="filter-menu" ref={wrapRef}>
      <button type="button" className="filter-btn" onClick={() => setOpen((v) => !v)}>
        {label}
        {selected.length > 0 && <span className="filter-btn__badge">{selected.length}</span>}
      </button>
      {open && (
        <div className="filter-menu__panel" data-no-pull-refresh>
          {hasGroups
            ? groups!.map((group) => (
                <div key={group.label} className="filter-menu__group">
                  <span className="filter-menu__group-label">{group.label}</span>
                  {group.options.map((opt) => (
                    <label key={opt} className="filter-check">
                      <input type="checkbox" checked={selected.includes(opt)} onChange={() => onToggle(opt, group.slug)} />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              ))
            : options!.map((opt) => (
                <label key={opt} className="filter-check">
                  <input type="checkbox" checked={selected.includes(opt)} onChange={() => onToggle(opt)} />
                  <span>{opt}</span>
                </label>
              ))}
        </div>
      )}
    </div>
  )
}
