import type { ReactNode } from 'react'

/** Card heading with a small icon in front: <GlassCard title={<CardTitle icon={<Palette />}>Aparência</CardTitle>}> */
export function CardTitle({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className="cfg-title">
      <span aria-hidden="true" style={{ display: 'inline-flex' }}>{icon}</span>
      {children}
    </span>
  )
}
