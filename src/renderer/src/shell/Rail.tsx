import { Plus } from 'lucide-react'
import { navigate } from '@/lib/router'
import { IconButton } from '@/ui/IconButton'
import { QUICK_ACTIONS } from './nav'

/**
 * Slim glass rail on the left edge of the panel: quick actions that open the create dialogs. Each glyph is the one its
 * kind of record uses elsewhere, with a small "+" badge so the rail reads as "create", not as a second menu of sections.
 */
export function Rail() {
  return (
    <nav className="gd-rail" aria-label="Ações rápidas">
      {QUICK_ACTIONS.map(({ label, icon: Icon, href }) => (
        <IconButton
          key={label}
          label={label}
          icon={<span className="gd-rail-icon"><Icon aria-hidden="true" /><Plus className="gd-rail-plus" aria-hidden="true" /></span>}
          variant="ghost"
          tooltip="right"
          onClick={() => navigate(href)}
        />
      ))}
    </nav>
  )
}
