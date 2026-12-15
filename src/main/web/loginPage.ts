const MESSAGES: Record<string, string> = {
  '1': 'Senha incorreta.',
  '2': 'Muitas tentativas. Aguarde alguns minutos e tente de novo.',
}

/** The only page served without a session: a plain form (no scripts), so it works before anything else loads. */
export function loginPage(error: string | null): string {
  const message = error && MESSAGES[error] ? `<p class="erro" role="alert">${MESSAGES[error]}</p>` : ''
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="dark">
<meta name="theme-color" content="#000000">
<title>Painel Pessoal</title>
<style>
  * { box-sizing: border-box; }
  html, body { height: 100%; margin: 0; background: #000; color: #f5f5f7; font: 550 15px/1.4 system-ui, -apple-system, "Segoe UI", sans-serif; }
  body { display: grid; place-items: center; padding: 24px; }
  main { width: min(100%, 360px); }
  h1 { margin: 0 0 4px; font-size: 26px; letter-spacing: -.04em; }
  p { margin: 0 0 22px; color: #9a9aa1; }
  label { display: block; margin-bottom: 8px; font-size: 13px; color: #c7c7cc; }
  input, button { width: 100%; min-height: 48px; border-radius: 14px; font: inherit; }
  input { padding: 0 14px; border: 1px solid #2c2c30; background: #141416; color: inherit; }
  input:focus { outline: 2px solid #8ff0d8; outline-offset: 2px; }
  button { margin-top: 14px; border: 0; background: #f5f5f7; color: #000; font-weight: 750; }
  .erro { margin: 12px 0 0; color: #ff8a80; font-size: 13px; }
</style>
</head>
<body>
<main>
  <h1>Painel Pessoal</h1>
  <p>Digite a senha de acesso.</p>
  <form method="post" action="/auth/login" autocomplete="on">
    <label for="senha">Senha</label>
    <input id="senha" name="senha" type="password" autocomplete="current-password" required autofocus>
    ${message}
    <button type="submit">Entrar</button>
  </form>
</main>
</body>
</html>`
}
