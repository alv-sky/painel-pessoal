import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ComponentType, type CSSProperties } from 'react'
import { useGSAP } from '@gsap/react'
import { gsap } from 'gsap'
import { resolveTone } from '@shared/contract'
import { setPortalRoot } from '@/lib/portal'
import { navigate, useRoute, type RouteName } from '@/lib/router'
import { useSettings } from '@/lib/settings'
import { useToast } from '@/lib/toast'
import { canAnimate, usePrefersReducedMotion } from '@/lib/motion'
import Config from '@/pages/Config'
import Economias from '@/pages/Economias'
import Financas from '@/pages/Financas'
import Inicio from '@/pages/Inicio'
import Sites from '@/pages/Sites'
import { Background } from './Background'
import { Dock } from './Dock'
import { PageBoundary } from './PageBoundary'
import { Rail } from './Rail'
import { TopBar } from './TopBar'

gsap.registerPlugin(useGSAP)
// Keep animations tied to the clock: with lag smoothing, a window whose frames are throttled (hidden, minimised)
// would play them in slow motion and leave pages half faded for many seconds.
gsap.ticker.lagSmoothing(0)

// Hidden component gallery at #/kit: not in the dock, loaded only when opened, and left out of the app's build
// (the condition is written out here, not imported, so the bundler can drop the gallery's chunk).
const KitGallery: ComponentType = import.meta.env.DEV || import.meta.env.VITE_KIT === '1' ? lazy(() => import('./KitGallery')) : () => null

const PAGES: Record<RouteName, ComponentType> = { inicio: Inicio, financas: Financas, economias: Economias, sites: Sites, config: Config, kit: KitGallery }
const TITLES: Record<RouteName, string> = { inicio: 'Início', financas: 'Finanças', economias: 'Economias', sites: 'Sites', config: 'Configurações', kit: 'Componentes' }

/** The window: background, top bar, rail, the glass panel that holds the page, and the dock. */
export function Shell() {
  const route = useRoute()
  const { settings, loading, update } = useSettings()
  const toast = useToast()
  const reduced = usePrefersReducedMotion()

  const { background } = settings
  const hasImage = background.mode === 'imagem' && background.imageUrl !== null
  // Imagem without an uploaded image behaves as Preto (the contract's resolveTone does the same for the tone).
  const bg = hasImage ? 'imagem' : background.mode === 'branco' ? 'branco' : 'preto'
  const tone = resolveTone(background)

  useEffect(() => { document.documentElement.dataset.bg = bg }, [bg])
  useEffect(() => { window.api.app.setTone(tone).catch(() => undefined) }, [tone])
  useEffect(() => { if (!route.known) navigate('#/inicio', { replace: true }) }, [route.known])
  useEffect(() => { document.title = `${TITLES[route.section]} · Painel Pessoal` }, [route.section])

  // A broken or missing image falls back to Preto and tells the user, every time it happens. While one fallback is
  // being saved no other starts; if saving it fails, no new attempt is made, so a failing save cannot loop.
  const fallingBack = useRef(false)
  const fallBackToPreto = useCallback((message: string) => {
    if (fallingBack.current) return
    fallingBack.current = true
    toast.error(message)
    void update({ background: { mode: 'preto' } }).then((saved) => { if (saved) fallingBack.current = false })
  }, [update, toast])
  const imageFailed = useCallback(() => {
    fallBackToPreto('Não foi possível carregar a imagem de fundo. O fundo voltou para preto.')
  }, [fallBackToPreto])
  // Main reports mode 'imagem' with no imageUrl when the copied image file is gone from the data folder.
  const imageMissing = !loading && background.mode === 'imagem' && background.imageUrl === null
  useEffect(() => {
    if (imageMissing) fallBackToPreto('A imagem de fundo não foi encontrada na pasta do app. O fundo voltou para preto.')
  }, [imageMissing, fallBackToPreto])

  // Page transition: the old page fades out, the new one fades in and its cards rise one after another.
  const [shown, setShown] = useState<RouteName>(route.section)
  const content = useRef<HTMLDivElement>(null)
  const scroller = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const layer = content.current
    if (route.section === shown) {
      if (layer) gsap.set(layer, { clearProps: 'opacity' })
      return
    }
    if (!canAnimate(reduced) || !layer) { setShown(route.section); return }
    const exit = gsap.to(layer, { opacity: 0, duration: 0.12, ease: 'power1.in', onComplete: () => setShown(route.section) })
    return () => { exit.kill() }
  }, [route.section, shown, reduced])

  useGSAP(() => {
    const layer = content.current
    if (!layer) return
    scroller.current?.scrollTo({ top: 0 })
    gsap.set(layer, { clearProps: 'opacity' })
    if (!canAnimate(reduced)) return
    // Opacity and movement only: blur filters on the whole page are slow to paint on weak GPUs.
    const enter = gsap.timeline({ defaults: { ease: 'power3.out' } })
    enter.fromTo(layer, { opacity: 0.4 }, { opacity: 1, clearProps: 'opacity', duration: 0.25 }, 0)
    const rising = layer.querySelectorAll('[data-gd-enter]')
    if (rising.length > 0) enter.from(rising, { y: 14, opacity: 0, stagger: 0.035, duration: 0.4, clearProps: 'transform,opacity' }, 0.02)
  }, { scope: content, dependencies: [shown, reduced, loading], revertOnUpdate: true })

  if (loading) return null
  const Page = PAGES[shown]
  const style = { '--gd-panel-frost': '14px' } as CSSProperties

  return (
    <div ref={setPortalRoot} className="gd-app" data-theme={tone} data-bg={bg} style={style}>
      {hasImage && background.imageUrl ? <Background url={background.imageUrl} blur={background.blur} dim={background.dim} onError={imageFailed} /> : null}
      <div className="gd-drag" aria-hidden="true" />
      <div className="gd-surround">
        <TopBar section={route.section} />
        <div className="gd-stage-wrap">
          <Rail />
          {/* Before the page in the DOM (its position is absolute), so the keyboard reaches the sections without tabbing through the whole page. */}
          <Dock active={route.section} />
          <main className="gd-stage" aria-label={TITLES[shown]}>
            <div className="gd-stage-scroll" ref={scroller}>
              <div className="gd-content" ref={content} key={shown}>
                <PageBoundary resetKey={shown}>
                  <Suspense fallback={null}><Page /></Suspense>
                </PageBoundary>
              </div>
            </div>
          </main>
        </div>
      </div>
    </div>
  )
}
