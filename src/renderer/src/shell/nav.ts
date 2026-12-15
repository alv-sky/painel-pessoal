import { CalendarClock, Globe, House, PiggyBank, Settings, TrendingDown, TrendingUp, Wallet, type LucideIcon } from 'lucide-react'
import { ROUTES } from '@shared/contract'
import type { Section } from '@/lib/router'

export const DOCK_ITEMS: ReadonlyArray<{ section: Section; label: string; icon: LucideIcon; href: string }> = [
  { section: 'inicio', label: 'Início', icon: House, href: ROUTES.inicio },
  { section: 'financas', label: 'Finanças', icon: Wallet, href: ROUTES.financas },
  { section: 'economias', label: 'Economias', icon: PiggyBank, href: ROUTES.economias },
  { section: 'sites', label: 'Sites', icon: Globe, href: ROUTES.sites },
  { section: 'config', label: 'Configurações', icon: Settings, href: ROUTES.config },
]

/** Quick actions of the rail: each opens the create dialog of its page (routes defined in docs/BUILD-NOTES.md). */
export const QUICK_ACTIONS: ReadonlyArray<{ label: string; icon: LucideIcon; href: string }> = [
  { label: 'Novo lucro', icon: TrendingUp, href: '#/financas?tab=lucros&novo=lucro' },
  { label: 'Nova despesa', icon: TrendingDown, href: '#/financas?tab=despesas&novo=despesa' },
  { label: 'Nova despesa fixa', icon: CalendarClock, href: '#/financas?tab=fixas&novo=fixa' },
  { label: 'Novo site', icon: Globe, href: '#/sites?novo=1' },
]
