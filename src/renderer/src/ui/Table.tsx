import type { ComponentProps } from 'react'
import { cx } from './cx'

/** Scrolls sideways when the table is wider than its card. Put a `caption` for screen readers. */
export function Table({ className, children, caption, ...rest }: ComponentProps<'table'> & { caption?: string }) {
  return (
    <div className="gd-table-wrap">
      <table className={cx('gd-table', className)} {...rest}>
        {caption ? <caption className="gd-sr">{caption}</caption> : null}
        {children}
      </table>
    </div>
  )
}

export function TableHead(props: ComponentProps<'thead'>) { return <thead {...props} /> }
export function TableBody(props: ComponentProps<'tbody'>) { return <tbody {...props} /> }

export interface RowProps extends ComponentProps<'tr'> {
  /** Marks the row the route asked for (?id=...). */
  highlighted?: boolean
  /** Dims the row (for example a denied site). */
  quiet?: boolean
}
export function Tr({ highlighted, quiet, onClick, ...rest }: RowProps) {
  return <tr data-highlight={highlighted || undefined} data-quiet={quiet || undefined} data-clickable={onClick ? 'true' : undefined} onClick={onClick} {...rest} />
}

export function Th({ align, ...rest }: Omit<ComponentProps<'th'>, 'align'> & { align?: 'end' | 'center' }) {
  return <th scope="col" data-align={align} {...rest} />
}

/** numeric right-aligns the cell and keeps it on one line (money, dates). */
export function Td({ numeric, align, ...rest }: Omit<ComponentProps<'td'>, 'align'> & { numeric?: boolean; align?: 'end' | 'center' }) {
  return <td data-numeric={numeric || undefined} data-align={align} {...rest} />
}
