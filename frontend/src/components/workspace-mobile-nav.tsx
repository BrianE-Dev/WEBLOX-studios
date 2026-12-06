'use client'

import { ReactNode, useEffect, useState } from 'react'
import { MoreHorizontal, X } from 'lucide-react'

export type WorkspaceMobileNavItem = {
  id: string
  label: string
  shortLabel?: string
  icon: ReactNode
  onSelect: () => void
}

type WorkspaceMobileNavProps = {
  items: WorkspaceMobileNavItem[]
  activeId: string
}

export default function WorkspaceMobileNav({ items, activeId }: WorkspaceMobileNavProps) {
  const [open, setOpen] = useState(false)
  const primaryItems = items.slice(0, 4)
  const overflowItems = items.slice(4)
  const activeInOverflow = overflowItems.some((item) => item.id === activeId)

  useEffect(() => {
    if (!open) return
    const previousOverflow = document.body.style.overflow
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  return <>
    <nav className={`workspace-mobile-tabs${overflowItems.length ? ' has-more' : ''}`} aria-label="Workspace navigation">
      {primaryItems.map((item) => <button
        key={item.id}
        type="button"
        className={`workspace-mobile-tab${activeId === item.id ? ' is-active' : ''}`}
        aria-label={item.label}
        aria-current={activeId === item.id ? 'page' : undefined}
        onClick={item.onSelect}
      >
        <span className="workspace-mobile-tab-icon" aria-hidden="true">{item.icon}</span>
        <span className="workspace-mobile-tab-label">{item.shortLabel || item.label}</span>
      </button>)}
      {overflowItems.length > 0 && <button
        type="button"
        className={`workspace-mobile-tab workspace-mobile-more${open || activeInOverflow ? ' is-active' : ''}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="More workspace pages"
        onClick={() => setOpen(true)}
      >
        <span className="workspace-mobile-tab-icon" aria-hidden="true"><MoreHorizontal size={21} /></span>
        <span className="workspace-mobile-tab-label">More</span>
      </button>}
    </nav>

    {open && <div className="workspace-mobile-sheet-layer">
      <button className="workspace-mobile-sheet-backdrop" type="button" aria-label="Close menu" onClick={() => setOpen(false)} />
      <section className="workspace-mobile-sheet" role="dialog" aria-modal="true" aria-label="Workspace navigation">
        <div className="workspace-mobile-sheet-handle" aria-hidden="true" />
        <header className="workspace-mobile-sheet-header">
          <button type="button" className="workspace-mobile-sheet-close" aria-label="Close menu" onClick={() => setOpen(false)}><X size={19} /></button>
        </header>
        <nav className="workspace-mobile-sheet-grid" aria-label="All workspace pages">
          {items.map((item) => <button
            key={item.id}
            type="button"
            className={`workspace-mobile-sheet-item${activeId === item.id ? ' is-active' : ''}`}
            aria-current={activeId === item.id ? 'page' : undefined}
            onClick={() => { setOpen(false); item.onSelect() }}
          >
            <span className="workspace-mobile-sheet-icon" aria-hidden="true">{item.icon}</span>
            <span>{item.label}</span>
          </button>)}
        </nav>
      </section>
    </div>}
  </>
}
