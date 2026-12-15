import { useState, type ReactNode } from 'react'
import { Globe, Inbox, Pencil, Plus, Trash2, TrendingUp, Wallet } from 'lucide-react'
import { CONTACT_STATUSES, PROGRESS_LABEL } from '@shared/contract'
import { currentMonth, todayISO } from '@shared/dates'
import { formatBRL } from '@shared/money'
import { useToast } from '@/lib/toast'
import {
  Button, ChangeBadge, Checkbox, ConfirmDialog, DateInput, Drawer, EmptyState, Field, GlassCard, IconButton, Menu, Modal, MoneyInput,
  MonthPicker, PageHeader, ProgressBar, Segmented, Select, Skeleton, Slider, Spinner, Stat, StatusPill, Table, TableBody, TableHead,
  TabPanel, Tabs, Td, TextArea, TextInput, Th, Toggle, Tooltip, Tr, contactTone, progressTone,
} from '@/ui'

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <GlassCard title={title}>{children}</GlassCard>
}

/** Dev-only gallery (#/kit): every piece of the UI kit in one place, for visual checks. It has no real data. */
export default function KitGallery() {
  const toast = useToast()
  const [period, setPeriod] = useState('30')
  const [tab, setTab] = useState<'lucros' | 'despesas' | 'fixas'>('lucros')
  const [month, setMonth] = useState(currentMonth())
  const [cents, setCents] = useState<number | null>(123456)
  const [badCents, setBadCents] = useState<number | null>(null)
  const [date, setDate] = useState<string | null>(todayISO())
  const [category, setCategory] = useState('')
  const [checked, setChecked] = useState(true)
  const [toggled, setToggled] = useState(true)
  const [blur, setBlur] = useState(12)
  const [modal, setModal] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [drawer, setDrawer] = useState(false)
  const [saving, setSaving] = useState(false)

  return (
    <div className="gd-page">
      <PageHeader
        title="Componentes"
        subtitle="Todas as peças do kit, para conferir o visual nos três fundos."
        actions={<Segmented label="Período" value={period} onChange={setPeriod} options={[{ value: '7', label: '7 dias' }, { value: '30', label: '30 dias' }, { value: '90', label: '90 dias' }]} />}
      />

      <div className="gd-grid gd-cols-4">
        <GlassCard variant="accent">
          <Stat label="Saldo do mês" value={formatBRL(1258090)} icon={<Wallet />} badge={<ChangeBadge value={12.5} />} hint="vs. mês anterior" />
        </GlassCard>
        <GlassCard><Stat label="Lucros" value={formatBRL(3150000)} icon={<TrendingUp />} badge={<ChangeBadge value={4.2} />} hint="vs. mês anterior" /></GlassCard>
        <GlassCard><Stat label="Despesas" value={formatBRL(742010)} badge={<ChangeBadge value={-8.1} invert />} hint="vs. mês anterior" /></GlassCard>
        <GlassCard variant="raised"><Stat label="Despesas fixas" value={formatBRL(120000)} badge={<ChangeBadge value={null} />} hint="primeiro mês" /></GlassCard>
      </div>

      <div className="gd-grid gd-cols-2">
        <Section title="Botões">
          <div className="gd-stack">
            <div className="gd-row">
              <Button variant="primary">Primário</Button>
              <Button variant="secondary">Secundário</Button>
              <Button variant="ghost">Discreto</Button>
              <Button variant="danger">Excluir</Button>
            </div>
            <div className="gd-row">
              <Button variant="primary" size="sm" icon={<Plus />}>Pequeno</Button>
              <Button variant="primary" size="lg" icon={<Plus />}>Grande</Button>
              <Button variant="primary" loading>Salvando</Button>
              <Button variant="secondary" disabled>Desativado</Button>
            </div>
            <div className="gd-row">
              <IconButton label="Editar" icon={<Pencil />} />
              <IconButton label="Marcado" icon={<Globe />} pressed />
              <IconButton label="Sólido" icon={<Plus />} variant="solid" />
              <IconButton label="Discreto" icon={<Trash2 />} variant="ghost" size="sm" />
              <Tooltip label="Dica sobre o botão"><Button>Passe o mouse</Button></Tooltip>
              <Menu label="Mais ações" items={[
                { label: 'Editar', icon: <Pencil />, onSelect: () => toast.info('Editar') },
                { label: 'Duplicar', onSelect: () => toast.info('Duplicar'), disabled: true },
                'separator',
                { label: 'Excluir', icon: <Trash2 />, danger: true, onSelect: () => setConfirm(true) },
              ]} />
            </div>
          </div>
        </Section>

        <Section title="Estados e progresso">
          <div className="gd-stack">
            <div className="gd-row">
              {CONTACT_STATUSES.map((status) => <StatusPill key={status} tone={contactTone[status]}>{status}</StatusPill>)}
            </div>
            <div className="gd-row">
              <StatusPill tone="progress">{PROGRESS_LABEL.em_desenvolvimento}</StatusPill>
              <StatusPill tone="done">{PROGRESS_LABEL.concluido}</StatusPill>
              <StatusPill tone="paid">Paga</StatusPill>
              <StatusPill tone="pending">Pendente</StatusPill>
              <StatusPill tone="overdue">Atrasada</StatusPill>
            </div>
            <div className="gd-row">
              <ChangeBadge value={12.5} /><ChangeBadge value={-3.4} /><ChangeBadge value={-3.4} invert /><ChangeBadge value={0} /><ChangeBadge value={null} />
            </div>
            <ProgressBar label="Meta do mês" value={64} />
            <ProgressBar label="Despesas pagas" value={30} tone="ochre" size="sm" />
            <div className="gd-row"><Spinner label="Carregando" /><Skeleton width={160} height={14} /><Skeleton width={80} height={14} radius={999} /></div>
          </div>
        </Section>

        <Section title="Campos">
          <div className="gd-stack">
            <Field label="Descrição" required hint="Como você vai reconhecer este lançamento."><TextInput placeholder="Ex.: Site da padaria" /></Field>
            <div className="gd-grid gd-cols-2">
              <Field label="Valor" required><MoneyInput value={cents} onChange={setCents} /></Field>
              <Field label="Valor inválido" error="Informe um valor maior que zero."><MoneyInput value={badCents} onChange={setBadCents} /></Field>
            </div>
            <div className="gd-grid gd-cols-2">
              <Field label="Data"><DateInput value={date} onChange={setDate} /></Field>
              <Field label="Categoria">
                <Select value={category} onChange={setCategory} placeholder="Escolha" options={[{ value: '1', label: 'Hospedagem' }, { value: '2', label: 'Ferramentas' }, { value: '3', label: 'Impostos' }]} />
              </Field>
            </div>
            <Field label="Observações"><TextArea rows={3} placeholder="Opcional" /></Field>
          </div>
        </Section>

        <Section title="Controles">
          <div className="gd-stack">
            <MonthPicker value={month} onChange={setMonth} />
            <Tabs id="kit" label="Tipo de lançamento" value={tab} onChange={setTab} tabs={[{ value: 'lucros', label: 'Lucros', count: 12 }, { value: 'despesas', label: 'Despesas', count: 5 }, { value: 'fixas', label: 'Fixas' }]} />
            <TabPanel tabsId="kit" value={tab}><p className="gd-muted">Conteúdo da aba selecionada.</p></TabPanel>
            <Checkbox checked={checked} onChange={setChecked} label="Repetir todo mês" description="Entra no saldo, paga ou não." />
            <Toggle checked={toggled} onChange={setToggled} label="Mostrar sites negados" />
            <Slider label="Desfoque da imagem" min={0} max={40} value={blur} onChange={setBlur} format={(v) => `${v} px`} />
          </div>
        </Section>

        <Section title="Tabela">
          <Table caption="Exemplo de tabela">
            <TableHead><tr><Th>Descrição</Th><Th>Data</Th><Th>Situação</Th><Th align="end">Valor</Th></tr></TableHead>
            <TableBody>
              <Tr><Td>Hospedagem anual</Td><Td>05/12/2026</Td><Td><StatusPill tone="paid">Paga</StatusPill></Td><Td numeric>{formatBRL(54900)}</Td></Tr>
              <Tr highlighted><Td>Domínio</Td><Td>10/12/2026</Td><Td><StatusPill tone="pending">Pendente</StatusPill></Td><Td numeric>{formatBRL(4000)}</Td></Tr>
              <Tr quiet><Td>Licença de plugin</Td><Td>15/12/2026</Td><Td><StatusPill tone="overdue">Atrasada</StatusPill></Td><Td numeric>{formatBRL(19990)}</Td></Tr>
            </TableBody>
          </Table>
        </Section>

        <Section title="Janelas e avisos">
          <div className="gd-row">
            <Button data-testid="kit-modal" onClick={() => setModal(true)}>Abrir janela</Button>
            <Button data-testid="kit-confirm" onClick={() => setConfirm(true)}>Confirmar exclusão</Button>
            <Button data-testid="kit-drawer" onClick={() => setDrawer(true)}>Abrir painel lateral</Button>
            <Button onClick={() => toast.success('Lançamento salvo.')}>Aviso de sucesso</Button>
            <Button onClick={() => toast.error('Não foi possível salvar. Tente de novo.')}>Aviso de erro</Button>
            <Button onClick={() => toast.info('Prévia atualizada em segundo plano.')}>Aviso de informação</Button>
          </div>
        </Section>

        <Section title="Estado vazio">
          <EmptyState icon={<Inbox />} title="Nenhum lucro neste mês" text="Registre o primeiro lucro para ver o saldo e o gráfico." action={<Button variant="primary" icon={<Plus />}>Novo lucro</Button>} />
        </Section>
      </div>

      <Modal
        open={modal}
        onClose={() => setModal(false)}
        title="Novo lucro"
        description="Preencha os dados do lançamento."
        footer={<><Button onClick={() => setModal(false)}>Cancelar</Button><Button variant="primary" loading={saving} onClick={() => { setSaving(true); window.setTimeout(() => { setSaving(false); setModal(false); toast.success('Lançamento salvo.') }, 600) }}>Salvar</Button></>}
      >
        <div className="gd-stack">
          <Field label="Descrição" required><TextInput placeholder="Ex.: Site da padaria" /></Field>
          <Field label="Valor" required><MoneyInput value={null} onChange={() => undefined} /></Field>
          <Field label="Observações"><TextArea rows={8} /></Field>
        </div>
      </Modal>
      <ConfirmDialog
        open={confirm}
        danger
        title="Excluir despesa?"
        message="A despesa “Hospedagem anual” será removida e não poderá ser recuperada."
        confirmLabel="Excluir"
        onConfirm={() => new Promise<void>((resolve) => window.setTimeout(resolve, 500))}
        onClose={() => setConfirm(false)}
      />
      <Drawer open={drawer} onClose={() => setDrawer(false)} title="Detalhes do site" description="Painel lateral para ver e editar um registro.">
        <div className="gd-stack"><Field label="Nome"><TextInput placeholder="Nome do site" /></Field><Skeleton height={120} radius={16} /></div>
      </Drawer>
    </div>
  )
}
