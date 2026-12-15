import { useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type RefObject } from 'react'
import { ChartColumn } from 'lucide-react'
import { gsap } from 'gsap'
import { useGSAP } from '@gsap/react'
import { formatMonthBR, formatMonthShortBR } from '@shared/dates'
import { formatBRL } from '@shared/money'
import { Button, EmptyState } from '@/ui'
import { canAnimate, navigate, routeHref, usePrefersReducedMotion } from '@/lib'
import { barPath, formatAxisCents, niceScale } from './chartMath'
import type { ChartPoint } from './overview'

gsap.registerPlugin(useGSAP)

const MIN_HEIGHT = 224
const MAX_HEIGHT = 380
const PAD = { top: 12, right: 8, bottom: 28, left: 58 }

function useSize(ref: RefObject<HTMLElement | null>): { width: number; height: number } {
  const [size, setSize] = useState({ width: 0, height: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const read = (width: number, height: number) => setSize((s) => (s.width === width && s.height === height ? s : { width, height }))
    read(el.clientWidth, el.clientHeight)
    const observer = new ResizeObserver(([entry]) => { if (entry) read(Math.round(entry.contentRect.width), Math.round(entry.contentRect.height)) })
    observer.observe(el)
    return () => observer.disconnect()
  }, [ref])
  return size
}

export function ChartLegend() {
  return (
    <ul className="ini-legend" aria-label="Legenda do gráfico">
      <li><i data-tone="teal" aria-hidden="true" />Lucros</li>
      <li><i data-tone="coral" aria-hidden="true" />Gastos <span>(despesas + fixas)</span></li>
    </ul>
  )
}

export function ChartEmpty({ months }: { months: number }) {
  return (
    <EmptyState
      icon={<ChartColumn />}
      title="Sem lançamentos para comparar"
      text={`Quando você registrar lucros e despesas, os ${months} últimos meses aparecem aqui, lado a lado.`}
      action={<Button size="sm" onClick={() => navigate(routeHref('financas', { tab: 'lucros', novo: 'lucro' }))}>Adicionar lucro</Button>}
    />
  )
}

/** Lucros against gastos per month: grouped bars in SVG. Hover, focus and arrow keys show the values of a month. */
export function RevenueChart({ points }: { points: readonly ChartPoint[] }) {
  const root = useRef<HTMLDivElement>(null)
  const { width, height: available } = useSize(root)
  // The card may be taller than the chart needs (the column beside it is longer): use the room instead of leaving it empty.
  const height = Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, available))
  const reduced = usePrefersReducedMotion()
  const [active, setActive] = useState<number | null>(null)
  const [stop, setStop] = useState(points.length - 1)
  const zones = useRef<(HTMLButtonElement | null)[]>([])

  const geometry = useMemo(() => {
    const max = points.reduce((m, p) => Math.max(m, p.lucrosCents, p.gastosCents), 0)
    const { top, step } = niceScale(max)
    const ticks: number[] = []
    for (let v = 0; v <= top; v += step) ticks.push(v)
    return { top, ticks }
  }, [points])

  const plotW = Math.max(0, width - PAD.left - PAD.right)
  const plotH = height - PAD.top - PAD.bottom
  const band = points.length > 0 ? plotW / points.length : 0
  const barW = Math.max(5, Math.min(22, band * 0.27))
  const gap = 3
  const yOf = (cents: number) => PAD.top + plotH - (cents / geometry.top) * plotH
  const signature = points.map((p) => `${p.month}:${p.lucrosCents}:${p.gastosCents}`).join('|')

  useGSAP(() => {
    if (!canAnimate(reduced) || width === 0) return
    gsap.from('.ini-bar', { scaleY: 0, duration: 0.55, ease: 'power3.out', stagger: 0.025, clearProps: 'transform' })
  }, { scope: root, dependencies: [signature, width > 0] })

  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const move = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : event.key === 'Home' ? -points.length : event.key === 'End' ? points.length : 0
    if (move === 0) return
    event.preventDefault()
    const next = Math.min(points.length - 1, Math.max(0, index + move))
    setStop(next)
    zones.current[next]?.focus()
  }

  const activePoint = active !== null ? points[active] : undefined
  const activeX = active !== null ? PAD.left + band * active + band / 2 : 0
  const tipOnLeft = active !== null && activeX > width * 0.55

  const first = points[0]
  const last = points[points.length - 1]
  const best = points.reduce((a, p) => (p.lucrosCents > a.lucrosCents ? p : a), points[0]!)

  return (
    <figure className="ini-chart" ref={root}>
      <figcaption className="gd-sr">
        Gráfico de barras de lucros e gastos por mês, de {first ? formatMonthShortBR(first.month) : ''} a {last ? formatMonthShortBR(last.month) : ''}.
        Maior lucro: {formatBRL(best.lucrosCents)} em {formatMonthBR(best.month)}. Use as setas para ouvir os valores de cada mês.
      </figcaption>
      {width > 0 ? (
        <div className="ini-chart-plot" style={{ blockSize: height }}>
          <svg width={width} height={height} aria-hidden="true" focusable="false">
            {geometry.ticks.map((tick) => (
              <g key={tick}>
                <line x1={PAD.left} x2={width - PAD.right} y1={yOf(tick)} y2={yOf(tick)} className="ini-grid" data-base={tick === 0 || undefined} />
                <text x={PAD.left - 10} y={yOf(tick)} dy="0.34em" textAnchor="end" className="ini-axis">{formatAxisCents(tick)}</text>
              </g>
            ))}
            {points.map((p, i) => {
              const cx = PAD.left + band * i + band / 2
              const lucroH = (p.lucrosCents / geometry.top) * plotH
              const gastoH = (p.gastosCents / geometry.top) * plotH
              return (
                <g key={p.month} data-dim={active !== null && active !== i ? '' : undefined}>
                  {active === i ? <rect x={PAD.left + band * i + 2} y={PAD.top - 6} width={Math.max(0, band - 4)} height={plotH + 6} rx={10} className="ini-hover" /> : null}
                  {p.lucrosCents > 0 ? <path className="ini-bar" data-tone="teal" d={barPath(cx - gap / 2 - barW, yOf(p.lucrosCents), barW, Math.max(lucroH, 2), 5)} /> : null}
                  {p.gastosCents > 0 ? <path className="ini-bar" data-tone="coral" d={barPath(cx + gap / 2, yOf(p.gastosCents), barW, Math.max(gastoH, 2), 5)} /> : null}
                  <text x={cx} y={height - 8} textAnchor="middle" className="ini-axis" data-current={i === points.length - 1 || undefined}>{formatMonthShortBR(p.month)}</text>
                </g>
              )
            })}
          </svg>
          <div className="ini-zones" role="group" aria-label="Valores por mês. Use as setas para percorrer os meses.">
            {points.map((p, i) => (
              <button
                key={p.month}
                type="button"
                ref={(el) => { zones.current[i] = el }}
                tabIndex={i === Math.min(stop, points.length - 1) ? 0 : -1}
                style={{ insetInlineStart: PAD.left + band * i, inlineSize: band }}
                aria-label={`${formatMonthBR(p.month)}: lucros ${formatBRL(p.lucrosCents)}, gastos ${formatBRL(p.gastosCents)}, saldo ${formatBRL(p.lucrosCents - p.gastosCents)}`}
                onMouseEnter={() => setActive(i)}
                onMouseLeave={() => setActive((a) => (a === i ? null : a))}
                onFocus={() => { setActive(i); setStop(i) }}
                onBlur={() => setActive((a) => (a === i ? null : a))}
                onKeyDown={(event) => onKeyDown(event, i)}
              />
            ))}
          </div>
          {activePoint ? (
            <div className="ini-tip" data-side={tipOnLeft ? 'left' : 'right'} style={{ insetInlineStart: activeX + (tipOnLeft ? -band / 2 - 8 : band / 2 + 8) }} aria-hidden="true">
              <strong>{formatMonthBR(activePoint.month)}</strong>
              <span><i data-tone="teal" />Lucros<b className="gd-num">{formatBRL(activePoint.lucrosCents)}</b></span>
              <span><i data-tone="coral" />Gastos<b className="gd-num">{formatBRL(activePoint.gastosCents)}</b></span>
              <span className="ini-tip-saldo">Saldo<b className="gd-num">{formatBRL(activePoint.lucrosCents - activePoint.gastosCents)}</b></span>
            </div>
          ) : null}
        </div>
      ) : null}
    </figure>
  )
}
