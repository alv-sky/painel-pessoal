import { Settings } from 'lucide-react'
import { ROUTES } from '@shared/contract'
import { navigate, type RouteName } from '@/lib/router'
import { IconButton } from '@/ui/IconButton'
import { BackgroundSwitch } from './BackgroundSwitch'
import { SearchBox } from './SearchBox'

function Logo() {
  return (
    <span className="gd-logo" aria-hidden="true">
      <svg viewBox="0 0 28 28" fill="none">
        <rect x="5" y="14" width="4.5" height="9" rx="1.6" fill="currentColor" />
        <rect x="11.75" y="9" width="4.5" height="14" rx="1.6" fill="currentColor" />
        <rect x="18.5" y="4.5" width="4.5" height="18.5" rx="1.6" fill="currentColor" />
      </svg>
    </span>
  )
}

/** Pill top bar: brand, search and the round buttons. The bar itself drags the window; every control opts out. */
export function TopBar({ section }: { section: RouteName }) {
  return (
    <header className="gd-top">
      <div className="gd-brand">
        <Logo />
        <div>
          <strong>Painel Pessoal</strong>
          <small>Dinheiro e sites</small>
        </div>
      </div>
      <SearchBox />
      <div className="gd-top-actions">
        <BackgroundSwitch />
        <IconButton label="Configurações" icon={<Settings aria-hidden="true" />} tooltip="bottom" current={section === 'config'} onClick={() => navigate(ROUTES.config)} />
      </div>
    </header>
  )
}
