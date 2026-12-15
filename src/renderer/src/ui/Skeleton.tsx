import type { CSSProperties } from 'react'
import { cx } from './cx'

export interface SkeletonProps {
  width?: number | string
  height?: number | string
  /** Border radius, for example 999 for a pill. */
  radius?: number | string
  className?: string
}

/** Placeholder block while data loads. Decorative: announce loading with a visible label or aria-busy on the container. */
export function Skeleton({ width = '100%', height = 16, radius, className }: SkeletonProps) {
  const style: CSSProperties = { inlineSize: width, blockSize: height, borderRadius: radius }
  return <span className={cx('gd-skeleton', className)} style={style} aria-hidden="true" />
}
