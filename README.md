# Painel Pessoal

> **Só quer usar o app?** Baixe o `Painel-Pessoal-Setup-1.0.0.exe` em [Releases](../../releases/latest) e dê dois cliques (Windows 10 ou 11).
> O instalador não é assinado: se o Windows mostrar um aviso azul, clique em **Mais informações** e depois em **Executar assim mesmo**.
> O app abre vazio e guarda tudo só no seu computador.

A Windows desktop app for one person who builds websites for clients. It keeps track of money (income, one-off expenses and monthly fixed expenses) and of the sites themselves: a preview of each site, its progress, the contact status with the client and a ready-made WhatsApp message. The interface is in Brazilian Portuguese.

Everything stays on this computer. There is no account, no server and no telemetry. The internet is used only to open WhatsApp links in the browser and to capture previews of sites that have a web address.

## Sections

- **Início**: totals for the chosen period (this month, 3, 6 or 12 months) with the change against the previous period, a lucros vs. gastos chart, the monthly goal, the sites funnel, fixed expenses due soon, sites ready for contact, follow-ups and recent activity.
- **Finanças**: lucros, despesas and despesas fixas. You can filter by month, category and text and export to CSV. A fixed expense repeats every month from its start month. Changing its amount only applies from a chosen month onwards, and each month can be marked as paid. A despesa can be **parcelada** (2x to 48x): the total becomes one entry per month, shown with a "3/10" badge; deleting one offers to delete all its installments.
- **Economias**: how much money is saved and where (poupança, reserva, caixinha...). One line per place with its amount and optional notes, and the total at the top (also shown as a card on Início). Stored in the `savings` table (migrations 3 and 4).
  - **Guardar** adds to a place and records a despesa in Finanças (category `Economias`); **Retirar** takes from it and records a lucro (category `Retirada de economias`). Both happen in one transaction, and the categories are created when missing.
  - Creating a place can optionally record its starting amount as a despesa. **Editar** only corrects the figures and records nothing in Finanças.
  - Deleting an automatic entry in Finanças does not change the saved amount; correct it with Editar.
- **Sites**: one card per site with a 2880 x 1800 preview captured from its address or from a local HTML file (you can also upload your own image). Each card shows the progress, the contact status (`mensagem enviada`, `proposta negada`, `proposta aceita`) with its history, and the WhatsApp action. The app never marks a message as sent unless you click to confirm it.
- **Configurações**: background (Preto, Branco or an image of yours), the WhatsApp message template, follow-up days, the monthly goal, the default country code, categories, backup and restore, the data folder and credits.

## Requirements

- Windows 10 or 11
- Node.js 20.19+ or 22.12+ and npm, for development (developed with Node 24)

The database uses `node:sqlite`, which is built into Electron, so no native modules have to be compiled.

## Development

```bash
npm install          # once
npm run dev          # Electron with the Vite dev server and hot reload
npm run typecheck    # TypeScript, main and renderer
npm test             # unit and integration tests (vitest)
npm run test:flows   # end-to-end run of the real app, see below
```

In development, `PAINEL_DATA_DIR=<folder>` points the app at another data folder, so your real data is never touched:

```bash
PAINEL_DATA_DIR="$TEMP/painel-teste" npm run dev
```

## Phone access (PWA over Tailscale)

The app can serve itself to a phone. Settings -> **Acesso pelo celular**: set a password and turn it on.

- A small web server (`src/main/web/`) listens on `127.0.0.1:8787` and on this computer's Tailscale addresses (100.64.0.0/10), never on the Wi-Fi. It serves the same interface and the same API as the window (`src/main/ipc/register.ts` `createInvoker`), so data stays only on this computer.
- Sign-in is a password (scrypt hash in `acesso-web.json` next to the database, outside the backup). Five wrong tries lock it for a minute, doubling up to 15. Sessions are cookies (HttpOnly, SameSite=Strict), 30 days, and a new password signs everything out.
- Methods that open dialogs or programs on the computer (export, folder pickers, open in browser...) are refused for the phone (`DESKTOP_ONLY` in `server.ts`); `src/renderer/src/lib/webApi.ts` builds `window.api` in the browser and handles the few that can run there (open links, WhatsApp).
- While it is on, closing the window keeps the app in the tray, and it can start with Windows (`--background`).
- Phone layout: `src/renderer/src/styles/mobile.css` (max-width 760px; tables become cards).
- To install it as an app the page needs https: run `tailscale serve --bg 8787` and open the `https://<pc>.<tailnet>.ts.net` address. Plain `http://100.x.x.x:8787` also works in the browser.
- The computer has to stay on with the app running.

## Building

```bash
npm run build        # main, preload and renderer into out/
npm start            # runs the built app (electron-vite preview)
npm run dist         # build + Windows installer (NSIS) into dist/
```

`npm run dist` needs a short project path. The installer tool (NSIS) cannot open files whose full path is longer than 260 characters, and it reads templates from `node_modules\app-builder-lib\templates\nsis\include\`. Keep the project folder path under about 170 characters (for example `C:\projetos\painel-pessoal`), or the build stops with `!include: could not open file`.

The installer is `dist/Painel-Pessoal-Setup-<version>.exe`. It installs for the current user, creates desktop and Start menu shortcuts and does not delete your data when you uninstall. It is not code-signed, so Windows SmartScreen will warn about an unknown publisher the first time it runs.

## Where the data lives

`%APPDATA%\Painel Pessoal\` (Electron's `userData` folder):

| Path | What it is |
| --- | --- |
| `painel.db` | SQLite database (all records and settings). Migrations are versioned and run in transactions. |
| `media\previews\` | Site previews, captured or uploaded |
| `media\bg\` | The background image you chose |
| `copias-de-seguranca\` | Safety copies written automatically before each restore, and damaged data set aside at startup |

Money is stored as integer cents, dates as `YYYY-MM-DD`. Configurações shows the exact folder and has a button to open it.

## Backup and restore

- **Exportar backup** (Configurações) writes one `.zip` containing `manifest.json`, `painel.db` and every image in `media/`.
- **Restaurar backup** picks a `.zip` and validates it before changing anything. It checks the manifest, the schema version, that the database opens and has the expected tables, and that every file name is safe. Only then does it ask for confirmation in a native dialog. It writes a safety copy of the current data to `copias-de-seguranca\antes-de-restaurar-<date>.zip`, swaps the data in, and reloads the window. If anything fails, the current data is put back and nothing changes.
- **Damaged data.** If the current database is damaged and cannot be copied into that zip, restore still works: the current files (`painel.db` and `media\`) are moved unchanged into the folder `copias-de-seguranca\antes-de-restaurar-<date>\` instead, and the confirmation says that the current data looks damaged. If the database cannot be opened at all when the app starts, a dialog offers **Restaurar um backup…**, **Começar com dados vazios** or **Sair**. With either of the first two, the damaged files are kept unchanged in `copias-de-seguranca\dados-danificados-<date>\`. Nothing is deleted.

## CSV export

The Lucros, Despesas and Despesas fixas tabs export what is on screen. The files are UTF-8 with a BOM and use `;` as the separator, with comma decimals (`1500,00`) and CRLF line endings, so they open correctly in Excel set to Portuguese (Brazil). Cells that start with `=`, `+`, `-` or `@` are neutralised so they are not run as formulas.

## Screenshots

```bash
npm run shots
```

This builds the app and starts it with `--shots`. That mode exists only in an unpackaged app. It creates a fresh temp data folder, fills it with made-up pt-BR data through the real data layer, and saves PNGs into `shots/`:

- every section on Preto, Branco and Imagem at 1440 x 900, one picture per screenful (`<bg>-1440-<route>[-n].png`)
- the four sections at 1024 x 700 (`<bg>-1024-<section>.png`)
- the main dialogs (new entry, change of a fixed amount, new site, site detail, WhatsApp message, search results)

The made-up data includes local HTML pages captured as previews and a generated background image. It exists only in that temp folder (`%TEMP%\painel-shots-*`), which is left in place so you can inspect it and is printed at the start of the run. The run exits with code 1 if the page logged any error or warning.

To look at the renderer alone with a mocked `window.api` (fixtures in `scripts/fixtures/<tag>.cjs`):

```bash
UI_TAG=sites UI_ROUTES="sites,sites?site=3" UI_BGS=preto,branco,imagem UI_SIZE=1440x900 npm run shots:ui
```

## End-to-end check

`npm run test:flows` builds the real app plus a small test harness into `out-flows/` and runs it seven times, in new temp folders:

1. It adds, edits and deletes a lucro, a despesa and a despesa fixa through the forms, changes a fixed amount from July and compares the totals with values worked out by hand. It then creates a site from a local HTML file and checks its 2880 x 1800 preview, opens WhatsApp (the link is recorded, not opened), sets and clears statuses, switches the background and exports CSV and a backup.
2. It relaunches on the same folder and checks that records, statuses, images and background are still there.
3. It restores the backup into an empty folder and runs the same checks.
4. It checks the first-run empty states.
5. It deletes the background image file from the folder of run 1 and starts the app on it again: the app must fall back to Preto with a message. It then tries to restore a file that is not a backup (refused, nothing changed), filters Despesas fixas by text and exports that CSV, checks that Enviar WhatsApp on a site in development asks first, and sets `proposta aceita` on a card to create the offered Lucro.
6. It damages the database header in a copy of the restored folder and starts the app: the recovery dialog must appear, restore the backup and keep the damaged file in `copias-de-seguranca\dados-danificados-<date>\`. Then it runs the checks of run 2.
7. It starts a preview capture of a local address that never answers and closes the window: the app must exit at once.

The harness answers native dialogs from a JSON file and records `shell.openExternal` instead of opening the browser. It also saves window snapshots (native title bar included) in the temp folder.

## Project layout

```
src/shared     contract.ts (every type and the whole window.api), money, dates and phone helpers
src/main       main process: database, IPC (zod-validated), previews, media protocol, backup, window, shots/
src/preload    exposes window.api built from the contract
src/renderer   React 19 + Tailwind 4: shell/, ui/ (kit), lib/, pages/, features/<section>/
tests          vitest suites (tests/main, tests/shared) and the Electron harness (tests/electron)
scripts        renderer-only screenshot tool and its fixtures
docs           UI-KIT.md (components)
```

## Security

The app window has `contextIsolation` and `sandbox` on and `nodeIntegration` off, runs under a strict CSP and only reaches main through the typed preload. Main validates every IPC argument and accepts calls only from the app window. Every permission request is denied and downloads are blocked. Only `http(s)` links and the site's local file open outside the app. Previews are captured in a hidden, offscreen, sandboxed window with its own in-memory session, no preload, and no popups, downloads or permissions.

## Credits

The visual design is based on **Glass Dashboard** by Automate Flows w/ Troy, published on 21st.dev under the MIT License: <https://21st.dev/@automateflows/components/glassy-dashboard>. The original source is kept in `reference/`. The credit also appears in Configurações → Sobre.

The font is Manrope (SIL Open Font License), bundled through `@fontsource-variable/manrope`. Icons are from Lucide (ISC License).
