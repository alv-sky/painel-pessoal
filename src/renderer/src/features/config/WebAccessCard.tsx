import { useState } from 'react'
import { Smartphone } from 'lucide-react'
import type { WebAccessStatus } from '@shared/contract'
import { errorMessage, useData, useToast } from '@/lib'
import { Button, Field, GlassCard, Skeleton, TextInput, Toggle } from '@/ui'
import { CardTitle } from './CardTitle'

const TAILSCALE_URL = 'https://tailscale.com/download'

/** Turns on the panel for the phone (a small web server in this app, behind a password). Desktop only. */
export function WebAccessCard() {
  const toast = useToast()
  const state = useData(() => window.api.web.status())
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const status: WebAccessStatus | undefined = state.data

  async function apply(next: { enabled: boolean; startWithWindows?: boolean }, withPassword = false) {
    setBusy(true)
    setError(null)
    try {
      await window.api.web.configure({ ...next, ...(withPassword && password ? { password } : {}) })
      if (withPassword) setPassword('')
      state.reload()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const copy = async (text: string) => {
    try { await navigator.clipboard.writeText(text); toast.success('Endereço copiado.') } catch { /* the address is on screen anyway */ }
  }

  return (
    <GlassCard
      as="section"
      title={<CardTitle icon={<Smartphone size={16} />}>Acesso pelo celular</CardTitle>}
      subtitle="Abra este painel no celular, de qualquer lugar. Seus dados continuam só neste computador."
    >
      {!status ? <Skeleton /> : (
        <div className="cfg-block" data-testid="cfg-web">
          <Toggle
            checked={status.enabled}
            disabled={busy || (!status.enabled && !status.hasPassword && password.length < 6)}
            onChange={(enabled) => void apply({ enabled, startWithWindows: status.startWithWindows }, true)}
            label="Ligar o acesso pelo celular"
            description={status.enabled && !status.running ? 'Ligado, mas não conseguiu iniciar. Reinicie o Painel.' : 'Enquanto estiver ligado, fechar a janela deixa o Painel rodando na bandeja do Windows.'}
          />
          <Field label={status.hasPassword ? 'Trocar a senha de acesso' : 'Senha de acesso'} hint="Pelo menos 6 caracteres. Trocar a senha desconecta todos os celulares.">
            <TextInput type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={status.hasPassword ? 'Nova senha' : 'Crie uma senha'} />
          </Field>
          <div className="cfg-actions">
            {status.hasPassword ? (
              <Button size="sm" disabled={busy || password.length < 6} onClick={() => void apply({ enabled: status.enabled, startWithWindows: status.startWithWindows }, true)}>Salvar a nova senha</Button>
            ) : null}
          </div>
          {status.enabled ? (
            <Toggle
              checked={status.startWithWindows}
              disabled={busy}
              onChange={(startWithWindows) => void apply({ enabled: true, startWithWindows })}
              label="Abrir junto com o Windows"
              description="Assim o celular funciona mesmo depois de reiniciar o computador."
            />
          ) : null}
          {error ? <p className="gd-error" role="alert">{error}</p> : null}
          {status.running ? (
            <div className="cfg-block">
              <small>Endereços deste computador</small>
              {status.urls.map((url) => (
                <div className="cfg-actions" key={url}>
                  <code className="cfg-code">{url}</code>
                  <Button size="sm" variant="ghost" onClick={() => void copy(url)}>Copiar</Button>
                </div>
              ))}
              {status.tailscale ? (
                <p className="cfg-local">No celular, com o Tailscale ligado, abra o endereço que começa com 100. Para instalar como app com https, rode <code className="cfg-code">tailscale serve --bg {status.port}</code> neste computador e use o endereço que ele mostrar.</p>
              ) : (
                <p className="cfg-local">Tailscale não encontrado neste computador. Instale em <code className="cfg-code">{TAILSCALE_URL}</code>, entre com a mesma conta no celular e reinicie o Painel.</p>
              )}
            </div>
          ) : null}
        </div>
      )}
    </GlassCard>
  )
}
