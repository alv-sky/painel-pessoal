import { useData } from '@/lib'
import { PageHeader } from '@/ui'
import { AboutCard } from '@/features/config/AboutCard'
import { AppearanceCard } from '@/features/config/AppearanceCard'
import { WebAccessCard } from '@/features/config/WebAccessCard'
import { BackupCard } from '@/features/config/BackupCard'
import { CategoriesCard } from '@/features/config/CategoriesCard'
import { ContactGoalsCard } from '@/features/config/ContactGoalsCard'
import { MessageCard } from '@/features/config/MessageCard'
import '@/features/config/config.css'

export default function Config() {
  // Backup, the data folder and the phone access only make sense on the computer itself.
  const onComputer = document.documentElement.dataset.platform !== 'web'
  // Shared by Backup (data folder) and Sobre (version): one request.
  const info = useData(() => window.api.data.info(), [], [])

  return (
    <div className="gd-page">
      <PageHeader title="Configurações" subtitle="Aparência, mensagem do WhatsApp, metas, categorias e backup." />
      <AppearanceCard />
      <div className="gd-grid gd-cols-2 cfg-columns">
        <MessageCard />
        <div className="gd-stack">
          <ContactGoalsCard />
          {onComputer ? <BackupCard info={info} /> : null}
        </div>
      </div>
      {onComputer ? <WebAccessCard /> : null}
      <CategoriesCard />
      <AboutCard info={info} />
    </div>
  )
}
