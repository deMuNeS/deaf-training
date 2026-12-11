// Gera os e-mails de autenticação do Supabase no visual do DEAF, em português e inglês.
// Rodar: node supabase/emails/gerar.mjs  (cria os .html desta pasta e o ASSUNTOS.md)
// Depois, colar cada .html no Supabase: Authentication > Emails > Templates (ver ASSUNTOS.md).
//
// O idioma vem da conta (user_metadata.lang, que o site guarda). Sem idioma salvo: inglês.
// {{ .ConfirmationURL }}, {{ .Email }} e {{ .NewEmail }} são preenchidos pelo próprio Supabase.

import { writeFileSync } from 'node:fs'

const DIR = new URL('./', import.meta.url)

// Mesmas cores de src/styles/theme.css (e-mail não lê o CSS do site: tudo vai escrito em cada tag)
const C = {
  bg: '#0B0E14',
  card: '#151A22',
  border: '#232A35',
  text: '#D9E4EC',
  muted: '#9AA7B3',
  primary: '#4FB3BF',
  onPrimary: '#07090D',
  accent: '#C2652E',
}
const SERIF = "'Cormorant Garamond', Georgia, 'Times New Roman', serif"
const SANS = "Manrope, 'Segoe UI', Arial, Helvetica, sans-serif"

// Texto nos dois idiomas: o Supabase escolhe na hora de enviar
const L = (pt, en) => `{{ if eq (printf "%v" .Data.lang) "pt-BR" }}${pt}{{ else }}${en}{{ end }}`

function page({ preheader, title, body, cta, note }) {
  return `<!DOCTYPE html>
<html lang="${L('pt-BR', 'en')}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">
<title>DEAF</title>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@700&family=Manrope:wght@400;700&display=swap" rel="stylesheet">
</head>
<body style="margin:0;padding:0;background:${C.bg};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${preheader}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.bg}" style="background:${C.bg};">
  <tr>
    <td align="center" style="padding:40px 16px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;">
        <tr>
          <td style="padding:0 6px 22px;font-family:${SERIF};font-size:30px;font-weight:700;letter-spacing:7px;color:${C.text};">
            DEAF <span style="font-family:${SANS};font-size:11px;font-weight:700;letter-spacing:3px;color:${C.muted};vertical-align:middle;">${L('TREINO', 'TRAINING')}</span>
          </td>
        </tr>
        <tr>
          <td bgcolor="${C.card}" style="background:${C.card};border:1px solid ${C.border};border-radius:18px;padding:36px 32px;">
            <div style="width:56px;height:3px;line-height:3px;font-size:3px;background:${C.accent};border-radius:2px;margin:0 0 26px;">&nbsp;</div>
            <h1 style="margin:0 0 14px;font-family:${SERIF};font-size:32px;line-height:1.15;font-weight:700;color:${C.text};">${title}</h1>
            <p style="margin:0 0 30px;font-family:${SANS};font-size:16px;line-height:1.6;color:${C.muted};">${body}</p>
            <table role="presentation" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td bgcolor="${C.primary}" style="background:${C.primary};border-radius:999px;">
                  <a href="{{ .ConfirmationURL }}" style="display:inline-block;padding:15px 30px;font-family:${SANS};font-size:16px;font-weight:700;color:${C.onPrimary};text-decoration:none;border-radius:999px;">${cta}</a>
                </td>
              </tr>
            </table>
            <p style="margin:30px 0 6px;font-family:${SANS};font-size:13px;line-height:1.5;color:${C.muted};">${L('Se o botão não funcionar, copie este link no navegador:', "If the button doesn't work, paste this link into your browser:")}</p>
            <p style="margin:0;font-family:${SANS};font-size:13px;line-height:1.5;word-break:break-all;"><a href="{{ .ConfirmationURL }}" style="color:${C.primary};text-decoration:underline;">{{ .ConfirmationURL }}</a></p>
          </td>
        </tr>
        <tr>
          <td style="padding:22px 6px 0;font-family:${SANS};font-size:13px;line-height:1.6;color:${C.muted};">${note}</td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>
`
}

// Cada e-mail: arquivo, onde colar no Supabase, assunto e textos
const EMAILS = [
  {
    file: 'confirmar-conta.html',
    template: 'Confirm signup',
    subject: L('Confirme sua conta no DEAF', 'Confirm your DEAF account'),
    preheader: L('Falta um toque para guardar seu progresso.', 'One tap left to keep your progress.'),
    title: L('Falta só confirmar', 'One step left'),
    body: L(
      'Toque no botão para confirmar seu e-mail. Depois disso, seu progresso no DEAF fica guardado na sua conta.',
      'Tap the button to confirm your email. After that, your DEAF progress is kept in your account.',
    ),
    cta: L('Confirmar conta', 'Confirm account'),
    note: L(
      'Você recebeu este e-mail porque {{ .Email }} foi usado para criar uma conta no DEAF. Se não foi você, é só ignorar: nenhuma conta é criada sem este link.',
      "You got this email because {{ .Email }} was used to create a DEAF account. If it wasn't you, just ignore it: no account is created without this link.",
    ),
  },
  {
    file: 'trocar-senha.html',
    template: 'Reset Password',
    subject: L('Troque sua senha do DEAF', 'Reset your DEAF password'),
    preheader: L('O link vale por 1 hora.', 'The link works for 1 hour.'),
    title: L('Vamos trocar sua senha', "Let's reset your password"),
    body: L(
      'Alguém pediu para trocar a senha da conta {{ .Email }}. Se foi você, toque no botão e escolha uma senha nova. O link vale por 1 hora.',
      'Someone asked to reset the password for {{ .Email }}. If it was you, tap the button and choose a new password. The link works for 1 hour.',
    ),
    cta: L('Escolher senha nova', 'Choose a new password'),
    note: L(
      'Se não foi você, ignore este e-mail: sua senha continua a mesma.',
      "If it wasn't you, ignore this email: your password stays the same.",
    ),
  },
  {
    file: 'trocar-email.html',
    template: 'Change Email Address',
    subject: L('Confirme seu novo e-mail no DEAF', 'Confirm your new DEAF email'),
    preheader: L('Confirme para trocar o e-mail da sua conta.', 'Confirm to change your account email.'),
    title: L('Confirme o e-mail novo', 'Confirm your new email'),
    body: L(
      'Você pediu para trocar o e-mail da sua conta de {{ .Email }} para {{ .NewEmail }}. Toque no botão para confirmar.',
      'You asked to change your account email from {{ .Email }} to {{ .NewEmail }}. Tap the button to confirm.',
    ),
    cta: L('Confirmar e-mail novo', 'Confirm new email'),
    note: L(
      'Se não foi você, ignore este e-mail: o e-mail da conta não muda.',
      "If it wasn't you, ignore this email: your account email won't change.",
    ),
  },
  {
    file: 'link-magico.html',
    template: 'Magic Link',
    subject: L('Seu link para entrar no DEAF', 'Your DEAF sign-in link'),
    preheader: L('Entre sem senha, com um toque.', 'Sign in without a password, with one tap.'),
    title: L('Seu link para entrar', 'Your sign-in link'),
    body: L(
      'Toque no botão para entrar na sua conta do DEAF. O link vale por 1 hora e só funciona uma vez.',
      'Tap the button to sign in to your DEAF account. The link works for 1 hour and only once.',
    ),
    cta: L('Entrar no DEAF', 'Sign in to DEAF'),
    note: L(
      'Se você não pediu para entrar, ignore este e-mail: ninguém entra sem este link.',
      "If you didn't ask to sign in, ignore this email: nobody gets in without this link.",
    ),
  },
]

let guide = `# E-mails de autenticação (Supabase)

Gerado por \`gerar.mjs\`: não edite à mão, mude o script e rode \`node supabase/emails/gerar.mjs\`.

No Supabase: **Authentication > Emails > Templates**. Para cada e-mail abaixo, abra o template,
cole o **assunto** no campo "Subject" e o conteúdo do arquivo .html no campo do corpo ("Message body"), e salve.

`
for (const email of EMAILS) {
  writeFileSync(new URL(email.file, DIR), page(email))
  guide += `## ${email.template}\n\n- Arquivo: \`${email.file}\`\n- Assunto:\n\n\`\`\`\n${email.subject}\n\`\`\`\n\n`
}
writeFileSync(new URL('ASSUNTOS.md', DIR), guide)
console.log(`${EMAILS.length} e-mails gerados.`)
