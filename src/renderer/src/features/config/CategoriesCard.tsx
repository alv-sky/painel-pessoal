import { Tags, TriangleAlert } from 'lucide-react'
import type { Category } from '@shared/contract'
import { useData } from '@/lib'
import { Button, EmptyState, GlassCard, Skeleton } from '@/ui'
import { CardTitle } from './CardTitle'
import { CategoryColumn, type KindInfo } from './CategoryColumn'

const KINDS: readonly KindInfo[] = [
  { kind: 'lucro', title: 'Lucros', records: 'Os lucros', empty: 'Nenhuma categoria de lucro ainda. Crie uma para agrupar o que você recebe, como um tipo de serviço.', placeholder: 'Nova categoria' },
  { kind: 'despesa', title: 'Despesas', records: 'As despesas', empty: 'Nenhuma categoria de despesa ainda. Crie uma para saber para onde o dinheiro vai.', placeholder: 'Nova categoria' },
  { kind: 'fixa', title: 'Despesas fixas', records: 'As despesas fixas', empty: 'Nenhuma categoria de despesa fixa ainda. Crie uma para contas que se repetem todo mês.', placeholder: 'Nova categoria' },
]

export function CategoriesCard() {
  const { data, loading, error, reload } = useData(() => window.api.categories.list(), [], ['categories'])
  const failedWithoutData = error !== null && data === undefined

  return (
    <GlassCard
      as="section"
      title={<CardTitle icon={<Tags size={16} />}>Categorias</CardTitle>}
      subtitle="Organizam seus lucros e despesas. Escolha uma ao registrar um lançamento."
    >
      {data === undefined && loading ? (
        <div className="cfg-cats" aria-busy="true" aria-label="Carregando categorias">
          {KINDS.map((kind) => <Skeleton key={kind.kind} height={150} radius={16} />)}
        </div>
      ) : failedWithoutData ? (
        <EmptyState
          icon={<TriangleAlert />}
          title="Não foi possível carregar as categorias"
          text={error}
          action={<Button variant="secondary" onClick={reload}>Tentar de novo</Button>}
        />
      ) : (
        <div className="cfg-cats">
          {KINDS.map((info) => (
            <CategoryColumn key={info.kind} info={info} categories={(data ?? []).filter((category: Category) => category.kind === info.kind)} onChanged={reload} />
          ))}
        </div>
      )}
    </GlassCard>
  )
}
