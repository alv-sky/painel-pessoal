import type { ModalProps } from './Modal'
import { OverlayShell } from './OverlayShell'

export type DrawerProps = Omit<ModalProps, 'size'> & { size?: 'md' | 'lg' }

/** Side panel that slides in from the right (for example the details of a site). Same behaviour as Modal. */
export function Drawer({ open, ...rest }: DrawerProps) {
  return open ? <OverlayShell kind="drawer" {...rest} /> : null
}
