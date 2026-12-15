import type { MouseEvent } from 'react'
import { Info } from 'lucide-react'
import type { DataInfo } from '@shared/contract'
import { useToast, type DataState } from '@/lib'
import { GlassCard, Skeleton } from '@/ui'
import { CardTitle } from './CardTitle'

const CREDIT_URL = 'https://21st.dev/@automateflows/components/glassy-dashboard'

export function AboutCard({ info }: { info: DataState<DataInfo> }) {
  const toast = useToast()

  const openCredit = async (event: MouseEvent) => {
    event.preventDefault()
    try {
      await window.api.app.openExternal(CREDIT_URL)
    } catch (err) {
      toast.error(err)
    }
  }

  return (
    <GlassCard as="section" title={<CardTitle icon={<Info size={16} />}>Sobre</CardTitle>}>
      <div className="cfg-about">
        <div>
          <p className="cfg-about-name">Painel Pessoal</p>
          <p className="cfg-about-ver" data-testid="cfg-versao">
            {info.data ? `Versão ${info.data.appVersion}` : info.error ? 'Versão indisponível' : <Skeleton height={12} width={90} />}
          </p>
        </div>
        <p className="cfg-credit">
          Visual baseado no <a href={CREDIT_URL} data-testid="cfg-credito" onClick={(event) => { void openCredit(event) }}>Glass Dashboard</a>, de Automate Flows w/ Troy (21st.dev), licença MIT
        </p>
      </div>
    </GlassCard>
  )
}
