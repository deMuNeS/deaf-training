import { useId, useState } from 'react'
import { Link } from 'react-router'
import { accountReturnUrl, supabase } from '../account/supabase.js'
import { useAccount } from '../account/AccountContext.jsx'
import { cleanUsername, isValidUsername } from '../account/username.js'
import Icon from '../components/Icon.jsx'
import { ACCOUNTS } from '../config.js'
import usePlayer from '../hooks/usePlayer.js'
import { useI18n } from '../i18n/I18nContext.jsx'
import { levelOf } from '../progress/player.js'
import { streakSummary } from '../progress/streak.js'

// Erros do Supabase em texto que a pessoa entende (o código vem em error.code)
const ERRORS = {
  invalid_credentials: 'wrongLogin',
  email_not_confirmed: 'notConfirmed',
  user_already_exists: 'exists',
  email_exists: 'exists',
  weak_password: 'weak',
  same_password: 'samePassword',
  over_email_send_rate_limit: 'tooMany',
  over_request_rate_limit: 'tooMany',
  email_address_invalid: 'badEmail',
}
const errorText = (t, error) => t(`account.errors.${ERRORS[error?.code] ?? 'failed'}`)

// Campo de senha com botão de mostrar/esconder
function PasswordField({ label, value, onChange, autoComplete, hint }) {
  const { t } = useI18n()
  const id = useId()
  const [show, setShow] = useState(false)
  return (
    <div className="acct__field">
      <label htmlFor={id}>{label}</label>
      <div className="acct__password">
        <input
          id={id}
          type={show ? 'text' : 'password'}
          value={value}
          required
          minLength={8}
          autoComplete={autoComplete}
          aria-describedby={hint ? `${id}-hint` : undefined}
          onChange={(e) => onChange(e.target.value)}
        />
        <button type="button" className="acct__reveal" aria-pressed={show} onClick={() => setShow((s) => !s)}>
          {show ? t('account.hide') : t('account.show')}
        </button>
      </div>
      {hint && (
        <p className="acct__hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
    </div>
  )
}

function Message({ message }) {
  if (!message) return <p className="acct__message" role="status" />
  return (
    <p className="acct__message" role="status" data-tone={message.tone}>
      {message.text}
    </p>
  )
}

// Sem conta: entrar, criar conta ou pedir o link para trocar a senha
function SignIn() {
  const { t, language } = useI18n()
  const [mode, setMode] = useState('signin') // signin | signup | reset
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null) // { tone: 'error' | 'ok', text }

  function pick(next) {
    setMode(next)
    setMessage(null)
  }

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setMessage(null)
    let result
    if (mode === 'signin') {
      result = await supabase.auth.signInWithPassword({ email, password })
    } else if (mode === 'signup') {
      result = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: accountReturnUrl(), data: { lang: language } } })
      // Com confirmação por e-mail ligada, a conta só vale depois do link.
      // E-mail que já tem conta volta sem erro (para ninguém descobrir quem é cliente), mas sem "identities"
      if (!result.error && !result.data.session) {
        const exists = result.data.user?.identities?.length === 0
        setMessage(exists ? { tone: 'error', text: t('account.errors.exists') } : { tone: 'ok', text: t('account.checkEmail', { email }) })
      }
    } else {
      result = await supabase.auth.resetPasswordForEmail(email, { redirectTo: accountReturnUrl() })
      if (!result.error) setMessage({ tone: 'ok', text: t('account.resetSent', { email }) })
    }
    if (result.error) setMessage({ tone: 'error', text: errorText(t, result.error) })
    setBusy(false)
  }

  async function google() {
    setMessage(null)
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: accountReturnUrl() } })
    if (error) setMessage({ tone: 'error', text: errorText(t, error) })
  }

  const submitText = { signin: t('account.signIn'), signup: t('account.signUp'), reset: t('account.sendLink') }[mode]

  return (
    <div className="scl__panel acct__card">
      {mode === 'reset' ? (
        <div className="acct__reset-head">
          <h2 className="acct__panel-title">{t('account.resetTitle')}</h2>
          <p className="acct__hint">{t('account.resetIntro')}</p>
        </div>
      ) : (
        <>
          <div className="scl__seg seg acct__modes" role="group" aria-label={t('account.modeLabel')}>
            {['signin', 'signup'].map((value) => (
              <button key={value} type="button" className="scl__chip" aria-pressed={mode === value} onClick={() => pick(value)}>
                {value === 'signin' ? t('account.signIn') : t('account.signUp')}
              </button>
            ))}
          </div>
          {ACCOUNTS.google && (
            <>
              <button type="button" className="btn btn--ghost acct__google" onClick={google}>
                {t('account.google')}
              </button>
              <p className="acct__or">
                <span>{t('account.or')}</span>
              </p>
            </>
          )}
        </>
      )}

      <form className="acct__form" onSubmit={submit}>
        <div className="acct__field">
          <label htmlFor="acct-email">{t('account.email')}</label>
          <input id="acct-email" type="email" value={email} required autoComplete="email" onChange={(e) => setEmail(e.target.value)} />
        </div>
        {mode !== 'reset' && (
          <PasswordField
            label={t('account.password')}
            value={password}
            onChange={setPassword}
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            hint={mode === 'signup' ? t('account.passwordHint') : null}
          />
        )}
        <Message message={message} />
        <button type="submit" className="btn btn--primary acct__submit" disabled={busy}>
          {busy ? t('account.wait') : submitText}
        </button>
      </form>

      {mode === 'signin' && (
        <button type="button" className="acct__link" onClick={() => pick('reset')}>
          {t('account.forgot')}
        </button>
      )}
      {mode === 'reset' && (
        <button type="button" className="acct__link" onClick={() => pick('signin')}>
          {t('account.backToSignIn')}
        </button>
      )}
    </div>
  )
}

// Senha nova: ao voltar do link do e-mail, ou para trocar a senha estando logado
function NewPassword({ title, onDone }) {
  const { t } = useI18n()
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null)

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (error) {
      setMessage({ tone: 'error', text: errorText(t, error) })
      return
    }
    setPassword('')
    setMessage({ tone: 'ok', text: t('account.passwordSaved') })
    onDone?.()
  }

  return (
    <form className="scl__panel acct__card acct__form" onSubmit={submit}>
      <h2 className="acct__panel-title">{title}</h2>
      <PasswordField label={t('account.newPassword')} value={password} onChange={setPassword} autoComplete="new-password" hint={t('account.passwordHint')} />
      <Message message={message} />
      <button type="submit" className="btn btn--ghost acct__submit" disabled={busy}>
        {busy ? t('account.wait') : t('account.savePassword')}
      </button>
    </form>
  )
}

// Nome de usuário: escolher (primeira vez) ou trocar. Público: aparece nos rankings.
function UsernameCard({ user, current, onDone }) {
  const { t } = useI18n()
  const account = useAccount()
  const [value, setValue] = useState(current ?? '')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null)

  async function submit(event) {
    event.preventDefault()
    const name = cleanUsername(value)
    if (!isValidUsername(name)) {
      setMessage({ tone: 'error', text: t('account.username.format') })
      return
    }
    if (name === current) {
      onDone?.()
      return
    }
    setBusy(true)
    setMessage(null)
    const { error } = await supabase.from('profiles').upsert({ id: user.id, username: name })
    setBusy(false)
    if (error) {
      // 23505 = já existe (a tabela não deixa dois iguais)
      setMessage({ tone: 'error', text: error.code === '23505' ? t('account.username.taken', { name }) : t('account.errors.failed') })
      return
    }
    account.setUsername(name)
    onDone?.()
  }

  return (
    <form className="scl__panel acct__card acct__form acct__username" onSubmit={submit}>
      <div>
        <h2 className="acct__panel-title">{current ? t('account.username.change') : t('account.username.choose')}</h2>
        <p className="acct__hint">{t('account.username.lead')}</p>
      </div>
      <div className="acct__field">
        <label htmlFor="acct-username">{t('account.username.label')}</label>
        <div className="acct__password acct__handle">
          <span aria-hidden="true">@</span>
          <input
            id="acct-username"
            type="text"
            value={value}
            required
            maxLength={21}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck="false"
            aria-describedby="acct-username-hint"
            onChange={(e) => setValue(e.target.value)}
          />
        </div>
        <p className="acct__hint" id="acct-username-hint">
          {t('account.username.hint')}
        </p>
      </div>
      <Message message={message} />
      <div className="acct__actions">
        <button type="submit" className="btn btn--primary acct__submit" disabled={busy}>
          {busy ? t('account.wait') : t('account.username.save')}
        </button>
        {current && (
          <button type="button" className="acct__link" onClick={onDone}>
            {t('account.username.cancel')}
          </button>
        )}
      </div>
    </form>
  )
}

// Logado: quem é, como entrou, o progresso e sair
function Profile({ user }) {
  const { t, language } = useI18n()
  const [profile] = usePlayer()
  const player = levelOf(profile.xp)
  const streak = streakSummary(profile, Date.now())
  const format = new Intl.NumberFormat(language)
  const byGoogle = user.app_metadata?.provider === 'google'
  const since = new Intl.DateTimeFormat(language, { dateStyle: 'long' }).format(new Date(user.created_at))
  const [leaving, setLeaving] = useState(false)
  const account = useAccount()
  const [editing, setEditing] = useState(false)
  const needsName = account.profileStatus === 'ready' && !account.username

  async function signOut() {
    setLeaving(true)
    await supabase.auth.signOut()
  }

  return (
    <div className="acct__grid">
      {(needsName || editing) && <UsernameCard user={user} current={account.username} onDone={() => setEditing(false)} />}
      <div className="scl__panel acct__card">
        <h2 className="acct__panel-title">{t('account.profileTitle')}</h2>
        <dl className="acct__facts">
          {account.username && (
            <div>
              <dt>{t('account.username.label')}</dt>
              <dd className="acct__name-row">
                <span>@{account.username}</span>
                {!editing && (
                  <button type="button" className="acct__link" onClick={() => setEditing(true)}>
                    {t('account.username.edit')}
                  </button>
                )}
              </dd>
            </div>
          )}
          {account.profileStatus === 'missing' && <p className="acct__hint">{t('account.username.unavailable')}</p>}
          <div>
            <dt>{t('account.email')}</dt>
            <dd className="acct__email">{user.email}</dd>
          </div>
          <div>
            <dt>{t('account.method')}</dt>
            <dd>{byGoogle ? 'Google' : t('account.methodEmail')}</dd>
          </div>
          <div>
            <dt>{t('account.since')}</dt>
            <dd>{since}</dd>
          </div>
        </dl>
        <button type="button" className="btn btn--ghost acct__submit" onClick={signOut} disabled={leaving}>
          {t('account.signOut')}
        </button>
      </div>

      <div className="scl__panel acct__card">
        <h2 className="acct__panel-title">{t('account.progressTitle')}</h2>
        <p className="acct__level">{t('player.title', { level: player.level })}</p>
        <p className="acct__hint">
          {t('player.total', { xp: format.format(profile.xp) })}
          {' · '}
          {streak.streak === 1 ? t('streak.oneDay') : t('streak.days', { n: format.format(streak.streak) })}
        </p>
        <p className="acct__hint">{t('account.localNote')}</p>
        <Link className="acct__link" to="/stats">
          {t('stats.open')}
        </Link>
      </div>

      {!byGoogle && <NewPassword title={t('account.changePassword')} />}
    </div>
  )
}

export default function Account() {
  const { t } = useI18n()
  const account = useAccount()

  let body = null
  if (!account.available) body = <p className="acct__hint">{t('account.unavailable')}</p>
  else if (account.loading) body = null
  else if (account.recovering) body = <NewPassword title={t('account.recoverTitle')} onDone={account.endRecovery} />
  else if (account.user) body = <Profile user={account.user} />
  else body = <SignIn />

  return (
    <section className="container acct">
      <header className="fbt__head">
        <div>
          <h1 className="fbt__title">{t('account.title')}</h1>
          <p className="fbt__intro">{account.user ? t('account.introIn') : t('account.intro')}</p>
        </div>
      </header>
      {body}
      <p className="acct__privacy">
        <Icon name="lock" size={16} />
        {t('account.privacy')}
      </p>
    </section>
  )
}
