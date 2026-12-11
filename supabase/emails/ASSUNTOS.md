# E-mails de autenticação (Supabase)

Gerado por `gerar.mjs`: não edite à mão, mude o script e rode `node supabase/emails/gerar.mjs`.

No Supabase: **Authentication > Emails > Templates**. Para cada e-mail abaixo, abra o template,
cole o **assunto** no campo "Subject" e o conteúdo do arquivo .html no campo do corpo ("Message body"), e salve.

## Confirm signup

- Arquivo: `confirmar-conta.html`
- Assunto:

```
{{ if eq (printf "%v" .Data.lang) "pt-BR" }}Confirme sua conta no DEAF{{ else }}Confirm your DEAF account{{ end }}
```

## Reset Password

- Arquivo: `trocar-senha.html`
- Assunto:

```
{{ if eq (printf "%v" .Data.lang) "pt-BR" }}Troque sua senha do DEAF{{ else }}Reset your DEAF password{{ end }}
```

## Change Email Address

- Arquivo: `trocar-email.html`
- Assunto:

```
{{ if eq (printf "%v" .Data.lang) "pt-BR" }}Confirme seu novo e-mail no DEAF{{ else }}Confirm your new DEAF email{{ end }}
```

## Magic Link

- Arquivo: `link-magico.html`
- Assunto:

```
{{ if eq (printf "%v" .Data.lang) "pt-BR" }}Seu link para entrar no DEAF{{ else }}Your DEAF sign-in link{{ end }}
```

