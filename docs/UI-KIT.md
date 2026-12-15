# UI kit and shell (for the page engineers)

Everything a page needs to look like the rest of the app. Read this file and the source of the piece you use (each is small). Do not copy colours, shadows or spacing into your page: use the tokens, classes and components below.

- Components: `import { Button, GlassCard, … } from '@/ui'` (the barrel `src/renderer/src/ui/index.ts`; each piece also lives in `@/ui/<Name>`).
- Hooks and helpers: `import { useRoute, useData, … } from '@/lib'` (barrel `src/renderer/src/lib/index.ts`).
- Money, dates, phone: only the helpers in `@shared/money`, `@shared/dates`, `@shared/phone`.
- All text is Brazilian Portuguese with accents. Contact status labels come from the contract (`CONTACT_STATUSES`) and are printed untouched.
- You own your page and `features/<yours>/**`. If you need a shared piece that is missing, build it inside your feature folder.

## 1. A page in 30 lines

A page is a default-exported component rendered inside the glass panel. Start with `PageHeader`, put everything in `.gd-page` (a vertical stack with 14px gaps), and use `GlassCard`s.

```tsx
import { Plus, Wallet } from 'lucide-react'
import { formatBRL } from '@shared/money'
import { currentMonth } from '@shared/dates'
import { useData, useRoute } from '@/lib'
import { Button, ChangeBadge, EmptyState, GlassCard, PageHeader, Skeleton, Stat } from '@/ui'

export default function Exemplo() {
  const route = useRoute()
  const month = currentMonth()
  const { data, loading, error, reload } = useData(() => window.api.finance.summary(month, month), [month], ['finance'])

  return (
    <div className="gd-page">
      <PageHeader title="Exemplo" subtitle="Uma linha em cinza embaixo do título." actions={<Button variant="primary" icon={<Plus />}>Novo</Button>} />
      {error ? (
        <GlassCard><EmptyState icon={<Wallet />} title="Não foi possível carregar" text={error} action={<Button onClick={reload}>Tentar de novo</Button>} /></GlassCard>
      ) : (
        <div className="gd-grid gd-cols-3">
          <GlassCard>
            {loading && !data ? <Skeleton height={60} /> : <Stat label="Saldo" value={formatBRL(data![0].saldoCents)} badge={<ChangeBadge value={null} />} />}
          </GlassCard>
        </div>
      )}
      <p className="gd-muted">Rota atual: {route.section}</p>
    </div>
  )
}
```

## 2. Layout inside the panel

The shell draws: draggable strip, pill top bar, rail (left), the large glass **panel**, and the dock (bottom). The panel scrolls inside itself; the top bar and dock never move. Your page only fills the scroll area:

- The scroll area has padding already (about 20-34px top, 36-49px sides, 74px bottom so the last card clears the dock). Do not add outer padding or a max-width.
- The panel is 556px tall at 1024 x 700 and grows with the window. Width of the content: 924 - paddings at the minimum window, capped at 1380px minus paddings when maximised. Design for 840px of content width and let grids flex.
- **Layout classes** (all use `minmax(0, 1fr)` columns, 12px gaps, so nothing overflows):

| Class | What it does |
| --- | --- |
| `.gd-page` | Vertical stack of the page sections (14px gap). Put it on your root element. |
| `.gd-stack` | Vertical stack with 12px gap, for content inside a card. |
| `.gd-row` | Horizontal wrap, vertically centred, 8px gap. `.gd-row-between` adds `justify-content: space-between`. |
| `.gd-grid` + `.gd-cols-2`, `.gd-cols-3`, `.gd-cols-4` | Equal columns. `.gd-cols-3` and `.gd-cols-4` become 2 columns under 1100px of window width, `.gd-cols-main` becomes 1. |
| `.gd-grid.gd-cols-auto` | As many 260px+ columns as fit (cards of sites). |
| `.gd-grid.gd-cols-main` | Wide main column (1.7fr) plus side column (1fr), for a chart next to a list. |
| `.gd-span-2`, `.gd-span-full` | A grid child spanning 2 columns or the whole row. |

- **Entrance animation:** `PageHeader` and `GlassCard` carry `data-gd-enter`; when a page is shown the shell makes those elements rise one after another (GSAP, skipped for reduced motion). Elements that appear later (after data loads, in dialogs) are not animated. To opt a custom element in, add the attribute `data-gd-enter`; opt a card out with `<GlassCard enter={false}>`.
- **Empty and loading states are part of the page:** show `Skeleton`s while `loading && data === undefined`, an `EmptyState` when there is nothing, and an `EmptyState` with a retry button when `error` is set. Never show sample data.

## 3. Tokens (colours) and typography

Tokens are CSS variables on the root element `.gd-app`, which has two attributes the shell keeps up to date:

- `data-theme` = `claro` or `escuro`
- `data-bg` = `preto`, `branco` or `imagem`

Preto is `#000000` with dark tokens, Branco is `#FFFFFF` with light tokens, Imagem uses the user's picture with the tone from `resolveTone()`. **Pages never branch on these**: use the variables and the result adapts. Text colours were checked for WCAG AA (4.5:1) on every combination, including worst-case photos.

| Token | Use |
| --- | --- |
| `--gd-ink` | Main text. |
| `--gd-muted` | Secondary text, hints, placeholders (AA on every surface). |
| `--gd-line` | Hairlines, dividers, input borders. `--gd-grid`: chart grid lines. `--gd-track`: empty part of progress bars and sliders. |
| `--gd-rim` | Border of glass surfaces (cards, panel). |
| `--gd-frame` | The panel tint. `--gd-rail`: top bar, rail and dock tint. |
| `--gd-card`, `--gd-card-light` | Card tint (background of `GlassCard`). |
| `--gd-raised` | Lighter surface that floats on a card (secondary button, raised card). |
| `--gd-inner` | Recessed surface (inputs, hover background, tiles inside a card). |
| `--gd-pill` | Base tint behind status pills and badges. |
| `--gd-surface` | Solid background for popovers, dialogs, tooltips. |
| `--gd-primary`, `--gd-primary-ink` | Dark solid pill (primary button, selected segment) and its text. |
| `--gd-pick`, `--gd-pick-ink` | Light raised pill (active dock item) and its text. |
| `--gd-teal` | Positive, paid, done (text and chart series). `--gd-coral`: negative, overdue, denied. `--gd-ochre`: warning, in progress. `--gd-blue`: information, message sent. `--gd-graph-ink`: neutral series. |
| `--gd-focus` | Focus ring colour. |
| `--gd-radius-card` (20px), `--gd-radius-panel` (34px), `--gd-radius-field` (14px) | Corner radii. |
| `--gd-font` | Manrope Variable (already the page font). |
| `--gd-dark-shadow` | RGB triplet for shadows: `box-shadow: 0 6px 18px rgb(var(--gd-dark-shadow) / 12%)`. |

Chart colours: use `var(--gd-teal)` for lucros, `var(--gd-coral)` for despesas, `var(--gd-ochre)` for fixas, `var(--gd-graph-ink)` neutral, `var(--gd-grid)` for grid lines and `var(--gd-muted)` for axis labels (works in inline SVG `style` or attributes such as `stroke="var(--gd-teal)"`).

**Typography:** 13px base, weight 550, tabular numbers everywhere (so money columns line up). Utility classes:

| Class | Effect |
| --- | --- |
| `.gd-muted` | Muted text colour. |
| `.gd-num` | Bold tabular figure with slightly tighter tracking. |
| `.gd-ellipsis` | Single line with `…` (needs a width limit, for example inside a grid cell). |
| `.gd-pos`, `.gd-neg`, `.gd-warn` | Text in teal, coral, ochre. |
| `.gd-divider` | 1px line between sections of a card. |
| `.gd-sr` | Visible only to screen readers. |

Tailwind 4 is installed and its utilities work (`mt-4`, `w-full`, `hidden`…), because the kit sits in a lower CSS layer. Prefer the classes above for anything visual; use Tailwind for spacing tweaks. Arbitrary values can read tokens: `text-[var(--gd-muted)]`.

## 4. Hooks and helpers (`@/lib`)

### `useRoute()`

```ts
const { section, params, setParam, clearParam, navigate, hash, known } = useRoute()
```

- `section`: `'inicio' | 'financas' | 'sites' | 'config'` (or `'kit'` in development builds, see below). Unknown hashes resolve to `'inicio'` and the shell rewrites the hash.
- `params`: query parameters of the hash as a read-only record of strings. `#/financas?tab=lucros&id=9` gives `{ tab: 'lucros', id: '9' }`. Validate them (the user can type anything).
- `setParam(key, value)`: sets one parameter and keeps the others, **without leaving the page** (replaces the history entry; pass `{ replace: false }` to push one). `value` may be a string or number; `null` or `''` removes it. `clearParam(key)` removes it.
- Use `setParam('tab', 'despesas')` for tabs and filters, and `clearParam('novo')` when the create dialog opened by `?novo=...` is closed.
- Module functions, usable anywhere: `navigate('#/sites?site=3')` (also accepts `/sites` and `sites`; `{ replace: true }` replaces), `setRouteParam(key, value)`, `routeHref('financas', { tab: 'lucros', id: 9 })` returns `'#/financas?tab=lucros&id=9'`, `parseHash(hash)`.
- Routes you must support (from BUILD-NOTES): `#/financas?tab=lucros|despesas|fixas&id=<id>&novo=lucro|despesa|fixa`, `#/sites?site=<id>&novo=1&status=<label>&andamento=em_desenvolvimento|concluido`. The **rail** of the shell links to the create routes: `#/financas?tab=lucros&novo=lucro`, `#/financas?tab=despesas&novo=despesa`, `#/financas?tab=fixas&novo=fixa`, `#/sites?novo=1`. A page must open its create dialog when it sees the parameter (also when it is already mounted: react to `params.novo` changing) and clear the parameter when the dialog closes.
- Changing only the query string does not play the page transition and does not remount your page.

### `useSettings()`

```ts
const { settings, loading, update, replace, refetch } = useSettings()
await update({ background: { blur: 12 } })   // optimistic: the screen changes at once
```

- `settings` is a full `Settings` (the defaults until the first load, so you can render straight away; the shell does not show anything before it is loaded, so pages always see real values).
- `update(patch)` takes a `SettingsPatch`. It changes the screen immediately (sliders and background switches feel instant), saves in order, resolves `true` when saved and `false` when it failed (the screen goes back to the saved value and an error toast is shown). Safe to call on every slider tick.
- `replace(settings)`: use it with the `Settings` returned by `chooseBackgroundImage()` and `removeBackgroundImage()` so the screen follows without waiting for the change event.
- Settings are refetched when main reports the `'settings'` or `'all'` scope.
- The shell already applies the background, the tone and the fallback to Preto for a broken image: pages only show and change values.

### `useData(fetcher, deps, scopes)`

```ts
const { data, loading, error, reload } = useData(
  () => window.api.finance.listEntries({ kind: 'lucro', from, to }),
  [from, to],          // run again when these change (like useEffect deps; keep the length constant)
  ['finance'],         // run again when main reports one of these scopes ('all' always counts)
)
```

- `data` is the last successful result and **stays while a new request runs**, so lists do not flash. Show a skeleton only for `loading && data === undefined`.
- `loading` is true while any request runs. `error` is a pt-BR message or `null`. `reload()` runs it again now.
- Answers of superseded requests are ignored.
- Scopes: `'finance'` (entries, fixed expenses, categories used there), `'sites'`, `'categories'`, `'settings'`, `'all'`. A page that shows site names inside entries should list `['finance', 'sites']`.

### `useToast()`

```ts
const toast = useToast()
toast.success('Lucro salvo.')
toast.info('Prévia atualizada.')
toast.error(err)        // a message string or anything thrown: shows errorMessage(err)
```

Toasts appear above the dock, disappear by themselves (errors stay longer), pause on hover and can be closed. Use them for outcomes of actions (saved, deleted, failed). Validation errors belong inside the form (`Field error`).

### `errorMessage(error, fallback?)`

Turns anything thrown into the message to show (strips Electron's wrapper, falls back to "Algo deu errado. Tente novamente."). Use it for inline errors: `setError(errorMessage(err))`.

### Other

- `usePrefersReducedMotion()` and `canAnimate(reduced)`: before starting your own GSAP animations (charts, count-ups): `const reduced = usePrefersReducedMotion()` in the component, then inside the effect `if (!canAnimate(reduced)) return` after setting the final state. `canAnimate` is false for reduced motion and for a window without focus (so the screenshot harness always shows final states). GSAP is configured with `lagSmoothing(0)` so animations follow the clock.
- `Portal` (`@/lib/portal`): renders into the themed root. Only needed if you build your own overlay; always do so instead of `createPortal(document.body)`, otherwise the tokens are missing.
- `useToday()`: today's local date, updated at local midnight and when the window gets focus. Put it in the deps of anything that depends on "today" or "this month" (Início and Finanças do), so an app left open overnight rolls over.
- `useDirty(values)`: true once the values differ from the first render. Dialogs with a form pass `dismissible={!saving && !dirty}`, so Escape or a click on the backdrop never throws typed work away (Cancelar and the X still close).

## 5. Components (`@/ui`)

Every piece is keyboard usable and labelled. Props not listed are the normal HTML props of the element (for example `onClick`, `disabled`, `className`, `data-testid`).

### `PageHeader`
`{ title: string; subtitle?: ReactNode; actions?: ReactNode }`. Big bold title, muted line, right slot (period selector, buttons). One per page, first child.
```tsx
<PageHeader title="Finanças" subtitle="Lucros, despesas e despesas fixas." actions={<MonthPicker value={month} onChange={setMonth} />} />
```

### `GlassCard`
`{ variant?: 'plain' | 'raised' | 'accent'; padding?: 'none' | 'sm' | 'md' | 'lg'; as?: 'div' | 'section' | 'article'; title?; subtitle?; action?; enter?: boolean }`.
`plain` is the default card, `raised` floats higher, `accent` is the solid teal card (**one per page**; text, pills, buttons inside it adapt). With `title`/`subtitle`/`action` the card starts with a header row. `padding="none"` for tables that touch the edges.
```tsx
<GlassCard title="Despesas fixas" subtitle="Vencem nos próximos 7 dias" action={<Button size="sm">Ver todas</Button>}>…</GlassCard>
<GlassCard variant="accent"><Stat label="Saldo" value={formatBRL(saldo)} /></GlassCard>
```

### `Button`
`{ variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; size?: 'sm' | 'md' | 'lg'; loading?: boolean; icon?: ReactNode }` (default `secondary`, `md`, `type="button"`). `primary` is the dark pill, `secondary` the light glass pill, `danger` for destructive confirms. `loading` disables, shows a spinner and keeps the width.
```tsx
<Button variant="primary" icon={<Plus />} loading={saving} onClick={save}>Salvar</Button>
```
For a submit button inside a `<form>` pass `type="submit"`.

### `IconButton`
`{ label: string (required); icon: ReactNode; size?: 'sm' | 'md'; variant?: 'glass' | 'ghost' | 'solid'; pressed?: boolean; current?: boolean; tooltip?: Placement | false }`. `label` is the accessible name and the tooltip. `pressed` sets `aria-pressed` (toggles), `current` sets `aria-current="page"`.
```tsx
<IconButton label="Editar" icon={<Pencil />} size="sm" variant="ghost" onClick={() => edit(row)} />
```

### `Tooltip`
`{ label: string; placement?: 'top' | 'bottom' | 'left' | 'right' | 'bottom-start' | 'bottom-end'; children: ReactElement }`. Wraps one focusable element. Shows on hover and keyboard focus, hides on Escape or click. Not for essential information.
```tsx
<Tooltip label="Copiar link"><Button size="sm">Copiar</Button></Tooltip>
```

### `Segmented`
`{ value: T; onChange(value: T): void; options: { value: T; label: ReactNode; icon?; disabled? }[]; label: string; size?: 'sm' | 'md' }`. Pill with one selected option (radio group, arrow keys). Good for period, filters with few options.
```tsx
<Segmented label="Período" value={period} onChange={setPeriod} options={[{ value: '6', label: '6 meses' }, { value: '12', label: '12 meses' }]} />
```

### `Tabs` and `TabPanel`
`Tabs: { id: string; value: T; onChange; tabs: { value: T; label: ReactNode; count?: number }[]; label: string }`; `TabPanel: { tabsId: string; value: string; children }`. Underlined tabs with arrow-key navigation; render the content of the selected tab inside a `TabPanel` with the same `id`.
```tsx
<Tabs id="financas" label="Tipo de lançamento" value={tab} onChange={(v) => setParam('tab', v)} tabs={[{ value: 'lucros', label: 'Lucros', count: 12 }, { value: 'despesas', label: 'Despesas' }]} />
<TabPanel tabsId="financas" value={tab}>…</TabPanel>
```

### `StatusPill`, `contactTone`, `progressTone`
`StatusPill: { tone?: 'sent' | 'denied' | 'accepted' | 'progress' | 'done' | 'paid' | 'pending' | 'overdue' | 'neutral'; dot?: boolean; children }`. It **prints the label it is given, untouched** (no capitalising). `contactTone` maps each `ContactStatus` to a tone and `progressTone` maps each `SiteProgress`.
```tsx
<StatusPill tone={contactTone['mensagem enviada']}>{'mensagem enviada'}</StatusPill>
{site.contactStatus && <StatusPill tone={contactTone[site.contactStatus]}>{site.contactStatus}</StatusPill>}
<StatusPill tone={progressTone[site.progress]}>{PROGRESS_LABEL[site.progress]}</StatusPill>
<StatusPill tone="paid">Paga</StatusPill> <StatusPill tone="pending">Pendente</StatusPill> <StatusPill tone="overdue">Atrasada</StatusPill>
```

### `ChangeBadge` and `percentChange`
`ChangeBadge: { value: number | null | undefined; invert?: boolean }`. `value` is a percent (`12.5` shows `+12,5%`). `null` shows "sem dados". `invert` is for numbers where going up is bad (despesas). `percentChange(current, previous)` returns the percent or `null` when `previous` is 0.
```tsx
<ChangeBadge value={percentChange(thisMonth.lucrosCents, lastMonth.lucrosCents)} />
<ChangeBadge value={percentChange(thisMonth.despesasCents, lastMonth.despesasCents)} invert />
```

### `Stat`
`{ label; value: ReactNode; hint?; icon?; badge?; size?: 'sm' | 'md' | 'lg'; tone?: 'default' | 'positive' | 'negative' }`. Label, big tabular figure, hint line (the `badge`, usually a `ChangeBadge`, goes before the hint). No frame: put it in a `GlassCard`.
```tsx
<GlassCard><Stat label="Lucros" value={formatBRL(cents)} icon={<TrendingUp />} badge={<ChangeBadge value={4.2} />} hint="vs. mês anterior" /></GlassCard>
```

### `Modal`
`{ open: boolean; onClose(): void; title: string; description?; children; footer?; size?: 'sm' | 'md' | 'lg'; dismissible?: boolean }`. Focus goes to the first field, Tab stays inside, Escape and a click outside close it (set `dismissible={false}` while saving), focus returns to the opener, a tall body scrolls and the footer stays visible. **Children are unmounted when closed**, so form state starts fresh every time: keep the form in a child component and initialise from props.
```tsx
<Modal open={open} onClose={close} title="Novo lucro" footer={<><Button onClick={close}>Cancelar</Button><Button variant="primary" loading={saving} onClick={save}>Salvar</Button></>}>
  <div className="gd-stack">…fields…</div>
</Modal>
```

### `ConfirmDialog`
`{ open; title; message: ReactNode; confirmLabel?; cancelLabel?; danger?: boolean; onConfirm(): void | Promise<void>; onClose(): void }`. Every delete goes through one. Focus starts on Cancel. While `onConfirm` is pending the button spins; it closes when `onConfirm` resolves and stays open showing the error message when it throws.
```tsx
<ConfirmDialog open={target !== null} danger title="Excluir despesa?" message={`“${target?.description}” será removida e não poderá ser recuperada.`}
  confirmLabel="Excluir" onConfirm={() => window.api.finance.deleteEntry(target!.id)} onClose={() => setTarget(null)} />
```

### `Drawer`
Same props as `Modal` (`size` is `'md' | 'lg'`). Side panel from the right, for details of a record.

### `Field`
`{ label: string; hint?; error?; required?: boolean; children }`. Label, control, hint and error message wired together (`htmlFor`, `aria-describedby`, `aria-invalid`). Put exactly one of `TextInput`, `TextArea`, `MoneyInput`, `DateInput` or `Select` inside; they pick up the id and the red state from it. `required` only adds the asterisk: validate yourself and pass `error`.
```tsx
<Field label="Descrição" required error={errors.description}><TextInput value={text} onChange={(e) => setText(e.target.value)} /></Field>
```
(`Slider`, `Toggle`, `Checkbox` and `Segmented` bring their own labels: do not wrap them in `Field`.)

### `TextInput`, `TextArea`
Normal input/textarea props plus `invalid?`; `TextInput` also has `prefix` and `suffix` (text or icon shown inside the field).

### `MoneyInput`
`{ value: number | null; onChange(cents: number | null): void; invalid? }` plus input props. A text field with an "R$" prefix: the user types `1.234,56` or `1234,56`; it reports **integer cents**, or `null` when the text is empty, zero, negative or invalid (non-empty invalid text turns red by itself). It reformats on blur. Loading a record: pass `value={entry.amountCents}`. To clear it from outside after invalid text, change its `key`.
```tsx
<Field label="Valor" required error={amountError}><MoneyInput value={cents} onChange={setCents} /></Field>
// on submit: if (cents === null) setAmountError('Informe um valor maior que zero.')
```

### `DateInput`
`{ value: ISODate | null; onChange(date: ISODate | null): void; min?; max? }` plus input props. The user types DD/MM/AAAA (slashes appear by themselves) or picks in the native calendar (button on the right). Reports an ISO date, `null` while empty, incomplete or not a real date (non-empty invalid text turns red). `min`/`max` only limit the calendar popup: validate typed dates in the form.

### `MonthPicker`
`{ value: YearMonth; onChange(month): void; min?; max?; label?: string }`. Arrows around the month name ("Dezembro de 2026").
```tsx
const [month, setMonth] = useState(currentMonth())
<MonthPicker value={month} onChange={setMonth} />
```

### `Select`
`{ value: string; onChange(value: string): void; options: { value: string; label: string; disabled? }[]; placeholder?; invalid? }`. Styled native select; values are strings, so convert ids (`String(id)` and `Number(value)`). For "no category" add an option with value `''`.

### `Checkbox`, `Toggle`
`{ checked: boolean; onChange(checked: boolean): void; label: ReactNode; description?: ReactNode }`. `Toggle` is an on/off switch (`role="switch"`) for settings that apply at once; `Checkbox` is a form checkbox.

### `Slider`
`{ value; onChange(value: number); min; max; step?; label: string; format?(value: number): string; disabled? }`. Visible label and current value. Arrow keys change by `step`.
```tsx
<Slider label="Desfoque" min={0} max={40} value={settings.background.blur} onChange={(blur) => update({ background: { blur } })} format={(v) => `${v} px`} />
```

### `Menu`
`{ label: string; items: (MenuItem | 'separator')[]; trigger?(props): ReactNode; placement? }` with `MenuItem = { label; icon?; onSelect(): void; danger?; disabled? }`. Dropdown opened from a "…" icon button (or your own trigger: spread the given props on a button). Arrow keys, Home, End, Escape (focus returns to the trigger) and outside click work. Rendered above everything, so it is never clipped by the scrolling panel.
```tsx
<Menu label={`Ações de ${site.name}`} items={[{ label: 'Editar', icon: <Pencil />, onSelect: edit }, 'separator', { label: 'Excluir', icon: <Trash2 />, danger: true, onSelect: askDelete }]} />
```
A destructive item should open a `ConfirmDialog`, not delete directly.

### `EmptyState`
`{ icon?: ReactNode; title: string; text?; action? }`. Use it for every empty list and failed load. Say what is missing and what to do.
```tsx
<EmptyState icon={<Inbox />} title="Nenhum lucro neste mês" text="Registre o primeiro lucro para ver o saldo." action={<Button variant="primary" icon={<Plus />}>Novo lucro</Button>} />
```

### `Spinner`, `Skeleton`, `ProgressBar`
- `Spinner: { size?: number; label?: string }` (without `label` it is decorative).
- `Skeleton: { width?; height?; radius?; className? }` placeholder block with shimmer.
- `ProgressBar: { value; max?; label: string; tone?: 'teal' | 'coral' | 'ochre' | 'blue' | 'ink'; size?: 'sm' | 'md' | 'lg' }` (`role="progressbar"`, animated width).
```tsx
<ProgressBar label="Meta do mês" value={lucrosCents} max={goalCents} />
```

### `Table`, `TableHead`, `TableBody`, `Tr`, `Th`, `Td`
Primitives for the glass table: `Table` scrolls sideways when the card is narrow (`caption` is read by screen readers), `Th` has `align`, `Td` has `numeric` (right aligned, one line: money and dates) and `align`, `Tr` has `highlighted` (the row asked for by `?id=`), `quiet` (dimmed, for denied sites) and a hover state. Row hover and click: give `Tr` an `onClick` (it gets a pointer cursor), and make it keyboard reachable by also putting a real button in the row.
```tsx
<GlassCard padding="sm">
  <Table caption="Lucros do mês">
    <TableHead><tr><Th>Descrição</Th><Th>Data</Th><Th align="end">Valor</Th></tr></TableHead>
    <TableBody>{rows.map((r) => <Tr key={r.id} highlighted={String(r.id) === route.params.id}><Td>{r.description}</Td><Td>{formatDateBR(r.date)}</Td><Td numeric>{formatBRL(r.amountCents)}</Td></Tr>)}</TableBody>
  </Table>
</GlassCard>
```

### `cx`
`cx('a', cond && 'b')` joins class names.

## 6. Shell facts worth knowing

- **Search** (Ctrl+K, top bar) calls `window.api.data.search` and navigates to `result.route`. Make sure your page handles the routes the backend returns (`?site=<id>`, `?tab=...&id=<id>`).
- **Background:** the shell loads settings before showing anything and applies Preto, Branco or Imagem. A broken or missing image falls back to Preto (saved through `settings.update`) with a toast, every time it happens. The top bar has quick swatches and the Configurações button.
- **Native window buttons** sit at the top right (about 140 x 36). The shell keeps a strip there; you never need to care. Anything clickable you place inside the page is already outside the drag area. If you ever build something fixed to the top of the window, opt out with `-webkit-app-region: no-drag`.
- **Error boundary:** every page is wrapped; a render error shows a friendly message with "Tentar de novo". It does not catch errors in event handlers or promises: catch those and use `toast.error`.
- **Dialogs and popups** render inside the themed root (never inside the scrolling panel), so they are not clipped and use the right tokens. Escape closes the innermost one only.
- **`#/kit`** is a hidden gallery that renders every piece with fake text (not in the dock). It exists only in `npm run dev` and in renderer builds made with `VITE_KIT=1`; the app's own build leaves it out (`KIT_ENABLED` in `lib/router.ts`). Open it to see a component in all three backgrounds: `VITE_KIT=1 UI_TAG=<yours> UI_ROUTES="kit" npm run shots:ui`.

## 7. Seeing your page with the screenshot harness

- Animations do not play in the harness (its window has no focus), so pages are captured in their final state. Frames of the hidden screenshot window are throttled (about 1 per second): after `UI_EVAL` changes the page (opens a dialog, scrolls), make the script return a promise that waits, for example `UI_EVAL="document.querySelector('[data-testid=novo]').click(); new Promise(r => setTimeout(r, 2500))"`, otherwise the picture can show the state before the change.
- Hover and focus effects are not reproducible there. Tooltips can be forced with `el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, relatedTarget: document.body }))`.
- The mocked `settings.update` mutates its object in place; the settings provider copies what it receives, so background changes made in your page still re-render.
- Put `data-testid` on the buttons you need to click from `UI_EVAL`.

## 8. Do and do not

- Do use `GlassCard` for every block, `PageHeader` once, `EmptyState`/`Skeleton` for non-data states, `ConfirmDialog` for every delete.
- Do keep money as integer cents and format with `formatBRL` (`formatCents` inside inputs); dates with `formatDateBR`; months with `formatMonthBR`.
- Do not hardcode colours, `rgba()` glass recipes, font sizes below 10px or `position: fixed` overlays.
- Do not add `backdrop-filter` to cards: nesting blurs inside the panel is slow and does not show.
- Do not use `window.confirm`/`alert`, remote images or remote fonts.
