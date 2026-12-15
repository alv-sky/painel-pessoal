import { useState } from 'react'
import { CircleAlert, DatabaseBackup, Download, FolderOpen, HardDrive, ShieldCheck, TriangleAlert, Upload } from 'lucide-react'
import type { DataInfo } from '@shared/contract'
import { errorMessage, useToast, type DataState } from '@/lib'
import { Button, GlassCard, Skeleton } from '@/ui'
import { CardTitle } from './CardTitle'

export function BackupCard({ info }: { info: DataState<DataInfo> }) {
  const toast = useToast()
  const [exporting, setExporting] = useState(false)
  const [restoring, setRestoring] = useState(false)
  const [restoreError, setRestoreError] = useState<string | null>(null)

  const exportBackup = async () => {
    setExporting(true)
    try {
      const path = await window.api.data.exportBackup()
      if (path) toast.success(`Backup salvo em ${path}`)
    } catch (err) {
      toast.error(err)
    } finally {
      setExporting(false)
    }
  }

  // The native dialogs choose the file and ask the final confirmation; the window reloads itself after a restore.
  const restoreBackup = async () => {
    setRestoring(true)
    setRestoreError(null)
    try {
      await window.api.data.restoreBackup()
    } catch (err) {
      const message = errorMessage(err)
      setRestoreError(message)
      toast.error(err)
    } finally {
      setRestoring(false)
    }
  }

  const openFolder = async () => {
    try {
      await window.api.data.openFolder()
    } catch (err) {
      toast.error(err)
    }
  }

  return (
    <GlassCard
      as="section"
      title={<CardTitle icon={<DatabaseBackup size={16} />}>Backup</CardTitle>}
      subtitle="Um único arquivo com seus dados e imagens, para guardar ou levar para outro computador."
    >
      <div className="cfg-block">
        <div className="cfg-actions">
          <Button data-testid="cfg-exportar" variant="primary" icon={<Download aria-hidden="true" />} loading={exporting} disabled={restoring} onClick={() => { void exportBackup() }}>
            Exportar backup
          </Button>
          <Button data-testid="cfg-restaurar" variant="secondary" icon={<Upload aria-hidden="true" />} loading={restoring} disabled={exporting} onClick={() => { void restoreBackup() }}>
            Restaurar backup
          </Button>
        </div>

        <p className="cfg-note" data-tone="warn">
          <TriangleAlert aria-hidden="true" />
          <span>
            <strong>Restaurar substitui todos os dados atuais</strong> pelos do arquivo escolhido. Antes disso o app salva uma cópia de segurança do que você tem agora. O Windows pede a confirmação final.
          </span>
        </p>
        {restoreError ? (
          <p className="gd-error" role="alert" data-testid="cfg-erro-restaurar"><CircleAlert aria-hidden="true" />{restoreError} Nada foi alterado.</p>
        ) : null}

        <hr className="gd-divider" />

        <div className="cfg-path">
          <HardDrive aria-hidden="true" size={18} />
          <div>
            <small>Pasta dos dados</small>
            {info.data ? (
              <span className="cfg-code" data-testid="cfg-pasta">{info.data.dataDir}</span>
            ) : info.error ? (
              <span className="gd-error" role="alert">{info.error} <button type="button" className="cfg-link" onClick={info.reload}>Tentar de novo</button></span>
            ) : (
              <Skeleton height={14} width="80%" />
            )}
          </div>
          <Button variant="secondary" size="sm" icon={<FolderOpen aria-hidden="true" />} disabled={!info.data} onClick={() => { void openFolder() }}>Abrir pasta</Button>
        </div>

        <p className="cfg-local">
          <ShieldCheck aria-hidden="true" />
          Tudo fica salvo só neste computador: sem conta, sem nuvem e sem envio de dados.
        </p>
      </div>
    </GlassCard>
  )
}
