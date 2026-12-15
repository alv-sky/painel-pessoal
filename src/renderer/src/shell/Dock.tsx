import { useEffect, useRef } from 'react'
import type { RouteName } from '@/lib/router'
import { DOCK_ITEMS } from './nav'

/** Floating pill at the bottom: the four sections. The active one is a raised light pill that slides between items. */
export function Dock({ active }: { active: RouteName }) {
  const nav = useRef<HTMLElement>(null)
  const marker = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const container = nav.current
    const indicator = marker.current
    if (!container || !indicator) return
    const adjust = () => {
      const current = container.querySelector<HTMLElement>('[aria-current="page"]')
      if (!current) { indicator.dataset.ready = 'false'; return }
      indicator.style.width = `${current.offsetWidth}px`
      indicator.style.height = `${current.offsetHeight}px`
      indicator.style.transform = `translate(${current.offsetLeft}px, ${current.offsetTop}px)`
      indicator.dataset.ready = 'true'
    }
    const observer = new ResizeObserver(adjust)
    observer.observe(container)
    container.querySelectorAll('a').forEach((link) => observer.observe(link))
    adjust()
    return () => observer.disconnect()
  }, [active])

  return (
    <nav ref={nav} className="gd-dock" aria-label="Seções">
      <span ref={marker} className="gd-dock-indicator" aria-hidden="true" />
      {DOCK_ITEMS.map(({ section, label, icon: Icon, href }) => (
        <a key={section} href={href} aria-current={active === section ? 'page' : undefined}>
          <Icon aria-hidden="true" />
          {label}
        </a>
      ))}
    </nav>
  )
}
