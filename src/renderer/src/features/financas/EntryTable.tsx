import { CreditCard, Globe, Pencil, QrCode, Trash2 } from 'lucide-react'
import { PAYMENT_METHOD_LABEL, type Entry, type EntryKind } from '@shared/contract'
import { formatDateBR } from '@shared/dates'
import { formatBRL } from '@shared/money'
import { IconButton, Table, TableBody, TableHead, Td, Th, Tr } from '@/ui'

export const entryRowId = (id: number) => `fin-entrada-${id}`

interface EntryTableProps {
  kind: EntryKind
  entries: readonly Entry[]
  highlightId: number | null
  onEdit: (entry: Entry) => void
  onDelete: (entry: Entry) => void
}

export function EntryTable({ kind, entries, highlightId, onEdit, onDelete }: EntryTableProps) {
  const label = kind === 'lucro' ? 'Lucros' : 'Despesas'
  const withPayment = kind === 'despesa'
  return (
    <Table caption={label} style={{ tableLayout: 'fixed' }}>
      <colgroup>
        <col style={{ inlineSize: 104 }} />
        <col />
        <col style={{ inlineSize: '23%' }} />
        {withPayment ? <col style={{ inlineSize: 156 }} /> : null}
        <col style={{ inlineSize: 132 }} />
        <col style={{ inlineSize: 84 }} />
      </colgroup>
      <TableHead>
        <tr>
          <Th>Data</Th>
          <Th>Descrição</Th>
          <Th>Categoria</Th>
          {withPayment ? <Th>Pagamento</Th> : null}
          <Th align="end">Valor</Th>
          <Th align="end"><span className="gd-sr">Ações</span></Th>
        </tr>
      </TableHead>
      <TableBody>
        {entries.map((entry) => (
          <Tr key={entry.id} id={entryRowId(entry.id)} highlighted={entry.id === highlightId}>
            <Td style={{ fontWeight: 600 }}>{formatDateBR(entry.date)}</Td>
            <Td>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, minInlineSize: 0 }}>
                <span className="gd-ellipsis" title={entry.description}>{entry.description}</span>
                {entry.installment ? (
                  <span className="fin-parcela" title={`Parcela ${entry.installment.number} de ${entry.installment.count}`} data-testid={`parcela-${entry.id}`}>
                    {entry.installment.number}/{entry.installment.count}
                  </span>
                ) : null}
              </div>
              {entry.siteName || entry.notes ? (
                <div className="gd-ellipsis gd-muted" style={{ fontSize: 11, fontWeight: 560, marginBlockStart: 2 }} title={[entry.siteName, entry.notes].filter(Boolean).join(' · ')}>
                  {entry.siteName ? <Globe aria-hidden="true" style={{ inlineSize: 11, blockSize: 11, display: 'inline', verticalAlign: '-1px', marginInlineEnd: 4 }} /> : null}
                  {[entry.siteName, entry.notes].filter(Boolean).join(' · ')}
                </div>
              ) : null}
            </Td>
            <Td>
              {entry.categoryName ? <div className="gd-ellipsis" title={entry.categoryName}>{entry.categoryName}</div> : <span className="gd-muted">Sem categoria</span>}
            </Td>
            {withPayment ? (
              <Td>
                {entry.paymentMethod ? (
                  <span className="gd-ellipsis" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }} title={PAYMENT_METHOD_LABEL[entry.paymentMethod]}>
                    {entry.paymentMethod === 'pix'
                      ? <QrCode aria-hidden="true" style={{ inlineSize: 13, blockSize: 13, flex: 'none' }} />
                      : <CreditCard aria-hidden="true" style={{ inlineSize: 13, blockSize: 13, flex: 'none' }} />}
                    {PAYMENT_METHOD_LABEL[entry.paymentMethod]}
                  </span>
                ) : <span className="gd-muted">—</span>}
              </Td>
            ) : null}
            <Td numeric>
              <span className={kind === 'lucro' ? 'gd-pos' : 'gd-neg'}>{formatBRL(entry.amountCents)}</span>
            </Td>
            <Td align="end" style={{ whiteSpace: 'nowrap' }}>
              <IconButton label={`Editar ${entry.description}`} icon={<Pencil aria-hidden="true" />} size="sm" variant="ghost" onClick={() => onEdit(entry)} data-testid={`editar-${entry.id}`} />
              <IconButton label={`Excluir ${entry.description}`} icon={<Trash2 aria-hidden="true" />} size="sm" variant="ghost" onClick={() => onDelete(entry)} data-testid={`excluir-${entry.id}`} />
            </Td>
          </Tr>
        ))}
      </TableBody>
    </Table>
  )
}
