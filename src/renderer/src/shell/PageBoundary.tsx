import { Component, type ErrorInfo, type ReactNode } from 'react'
import { TriangleAlert } from 'lucide-react'
import { Button } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'

interface Props {
  children: ReactNode
  /** When this changes (the section), a previous error is forgotten. */
  resetKey: string
}

/** Catches errors thrown while rendering a page so the shell, top bar and dock keep working. */
export class PageBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Erro ao exibir a página:', error, info.componentStack)
  }

  componentDidUpdate(previous: Props): void {
    if (previous.resetKey !== this.props.resetKey && this.state.failed) this.setState({ failed: false })
  }

  render(): ReactNode {
    if (!this.state.failed) return this.props.children
    return (
      <EmptyState
        icon={<TriangleAlert />}
        title="Algo deu errado nesta página"
        text="Não foi possível mostrar esta página. Tente de novo; se o problema continuar, abra outra seção e volte."
        action={<Button variant="primary" onClick={() => this.setState({ failed: false })}>Tentar de novo</Button>}
      />
    )
  }
}
