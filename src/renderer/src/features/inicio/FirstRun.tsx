import type { ReactNode } from 'react'
import { Globe, Sparkles, TrendingDown, TrendingUp } from 'lucide-react'
import { Button, GlassCard } from '@/ui'
import { navigate, routeHref } from '@/lib'

interface FirstAction { key: string; icon: ReactNode; title: string; text: string; label: string; target: string; primary?: boolean }

const ACTIONS: FirstAction[] = [
  {
    key: 'lucro', icon: <TrendingUp />, title: 'Registre um lucro',
    text: 'Pagamentos de clientes e outras entradas. Eles formam o seu saldo e a sua meta do mês.',
    label: 'Adicionar lucro', target: routeHref('financas', { tab: 'lucros', novo: 'lucro' }), primary: true,
  },
  {
    key: 'despesa', icon: <TrendingDown />, title: 'Registre uma despesa',
    text: 'Gastos avulsos, como domínio, hospedagem ou ferramentas, para saber quanto sobra.',
    label: 'Adicionar despesa', target: routeHref('financas', { tab: 'despesas', novo: 'despesa' }),
  },
  {
    key: 'site', icon: <Globe />, title: 'Cadastre um site',
    text: 'Guarde os sites que você cria e acompanhe cada contato com o cliente até a proposta aceita.',
    label: 'Adicionar site', target: routeHref('sites', { novo: 1 }),
  },
]

/** Shown when there are no entries, fixed expenses or sites yet, instead of a page full of zeros. */
export function FirstRun() {
  return (
    <GlassCard variant="raised" padding="lg" className="ini-first" data-testid="primeiro-uso">
      <div className="ini-first-head">
        <span aria-hidden="true"><Sparkles /></span>
        <h2>Bem-vindo ao seu painel</h2>
        <p>Aqui você vê o saldo do mês, as contas a vencer e os sites que precisam de contato. Comece adicionando o primeiro item.</p>
      </div>
      <div className="ini-first-actions">
        {ACTIONS.map((action) => (
          <div key={action.key} className="ini-first-tile">
            <span aria-hidden="true">{action.icon}</span>
            <strong>{action.title}</strong>
            <p>{action.text}</p>
            <Button variant={action.primary ? 'primary' : 'secondary'} data-testid={`primeiro-${action.key}`} onClick={() => navigate(action.target)}>
              {action.label}
            </Button>
          </div>
        ))}
      </div>
    </GlassCard>
  )
}
