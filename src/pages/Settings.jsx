import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { useAccount } from '../account/AccountContext.jsx'
import { supabase } from '../account/supabase.js'
import Icon from '../components/Icon.jsx'
import { ACCOUNTS, SETTINGS, XP } from '../config.js'
import usePlayer from '../hooks/usePlayer.js'
import useSettings from '../hooks/useSettings.js'
import { useI18n } from '../i18n/I18nContext.jsx'
import { chooseGoal } from '../progress/rewards.js'
import { streakSummary } from '../progress/streak.js'
import { clearLocalProgress, exportData } from '../settings/data.js'
import { accentColor } from '../settings/settings.js'

// Seções do menu da esquerda e o que cada uma tem, na ordem
const SECTIONS = [
  { id: 'general', icon: 'settings', rows: ['goal', 'weekStart', 'sounds'] },
  { id: 'appearance', icon: 'palette', rows: ['accent', 'theme', 'textSize', 'motion'] },
  { id: 'practice', icon: 'fretboard', rows: ['hand', 'noteNames', 'instrument'] },
  { id: 'notifications', icon: 'bell', rows: ['reminder', 'streakRisk', 'news'] },
  { id: 'privacy', icon: 'lock', rows: ['rankings', 'publicProfile', 'account', 'export', 'clearLocal', 'deleteAccount'] },
]

// Opções de ligar e desligar (as outras são escolhas, cores ou botões)
const TOGGLES = ['sounds', 'reminder', 'streakRisk', 'news', 'rankings', 'publicProfile']

// Configurações: o menu de seções à esquerda (abas) e as opções da seção à direita.
// No celular o menu vira uma fileira que rola para o lado, em cima das opções.
export default function Settings() {
  const { t } = useI18n()
  const [section, setSection] = useState(SECTIONS[0].id)
  const tabs = useRef({})
  const current = SECTIONS.find((s) => s.id === section)

  // Teclado nas abas: setas andam (e já abrem a seção), Home e End vão para a primeira e a última
  const onKeyDown = (e) => {
    const i = SECTIONS.findIndex((s) => s.id === section)
    const moves = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: SECTIONS.length - 1 }
    if (!(e.key in moves)) return
    e.preventDefault()
    const next = SECTIONS[(moves[e.key] + SECTIONS.length) % SECTIONS.length].id
    setSection(next)
    tabs.current[next]?.focus()
  }

  return (
    <section className="container set">
      <header className="fbt__head">
        <div>
          <h1 className="fbt__title">{t('settings.title')}</h1>
          <p className="fbt__intro">{t('settings.intro')}</p>
        </div>
      </header>

      <div className="set__layout">
        <div className="set__nav" role="tablist" aria-orientation="vertical" aria-label={t('settings.sectionsLabel')} onKeyDown={onKeyDown}>
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              ref={(el) => (tabs.current[s.id] = el)}
              type="button"
              role="tab"
              id={`set-tab-${s.id}`}
              className="set__tab"
              aria-selected={s.id === section}
              aria-controls="set-panel"
              tabIndex={s.id === section ? 0 : -1}
              onClick={() => setSection(s.id)}
            >
              <Icon name={s.icon} size={20} />
              {t(`settings.sections.${s.id}.name`)}
            </button>
          ))}
        </div>

        {/* key: trocar de seção remonta o painel, e ele entra com a animação */}
        <div className="set__panel" role="tabpanel" id="set-panel" aria-labelledby={`set-tab-${section}`} key={section}>
          <h2 className="set__panel-title">{t(`settings.sections.${section}.name`)}</h2>
          <p className="set__lead">{t(`settings.sections.${section}.lead`)}</p>
          {current.rows.map((id, i) => (id === 'goal' ? <GoalRow key={id} index={i} /> : <OptionRow key={id} id={id} index={i} />))}
        </div>
      </div>
    </section>
  )
}

// Uma linha: nome e explicação à esquerda, o controle à direita
function Row({ id, index, label, hint, soon, stack, children }) {
  const { t } = useI18n()
  return (
    <div className={stack ? 'set__row set__row--stack' : 'set__row'} style={{ '--i': index }}>
      <div className="set__text">
        <h3 className="set__label" id={`set-${id}`}>
          {label}
          {soon && <span className="set__soon">{t('settings.soon')}</span>}
        </h3>
        <p className="set__hint" id={`set-${id}-hint`}>
          {hint}
        </p>
      </div>
      <div className="set__control">{children}</div>
    </div>
  )
}

function OptionRow({ id, index }) {
  const { t } = useI18n()
  const [settings, save] = useSettings()
  const account = useAccount()
  const text = (key) => t(`settings.options.${id}.${key}`)
  const soon = SETTINGS.soon.includes(id)
  let control

  if (TOGGLES.includes(id)) {
    control = (
      <button
        type="button"
        role="switch"
        className="switch"
        aria-checked={Boolean(settings[id])}
        aria-labelledby={`set-${id}`}
        aria-describedby={`set-${id}-hint`}
        onClick={() => save(id, !settings[id])}
      >
        <span className="switch__knob" />
      </button>
    )
  } else if (id === 'accent') {
    control = (
      <div className="set__swatches" role="group" aria-labelledby={`set-${id}`}>
        {Object.keys(SETTINGS.accents).map((name) => (
          <button
            key={name}
            type="button"
            className="set__swatch"
            style={{ '--swatch': accentColor(name) }}
            aria-pressed={settings.accent === name}
            aria-label={text(name)}
            title={text(name)}
            onClick={() => save('accent', name)}
          />
        ))}
      </div>
    )
  } else if (SETTINGS.choices[id]) {
    control = (
      <div className="scl__seg seg" role="group" aria-labelledby={`set-${id}`}>
        {SETTINGS.choices[id].map((value) => (
          <button key={value} type="button" className="scl__chip" aria-pressed={settings[id] === value} onClick={() => save(id, value)}>
            {text(value)}
          </button>
        ))}
      </div>
    )
  } else if (id === 'account') {
    control = (
      <Link className="btn btn--ghost" to={ACCOUNTS.path}>
        {text('action')}
      </Link>
    )
  } else if (id === 'export') {
    control = (
      <button type="button" className="btn btn--ghost" onClick={() => exportData()}>
        {text('action')}
      </button>
    )
  } else if (id === 'clearLocal') {
    // Apaga e recarrega a página: tudo o que estava na memória volta do zero
    control = (
      <DangerAction
        id={id}
        label={text('action')}
        title={text('title')}
        body={text('body')}
        confirm={text('confirm')}
        onConfirm={() => {
          clearLocalProgress()
          window.location.reload()
        }}
      />
    )
  } else if (id === 'deleteAccount') {
    // Quem apaga é a função delete_own_account do banco (supabase/02_excluir_conta.sql)
    const name = account.username ? `@${account.username}` : account.user?.email
    control = (
      <DangerAction
        id={id}
        label={text('action')}
        title={t('settings.options.deleteAccount.title', { name })}
        body={text('body')}
        confirm={text('confirm')}
        disabled={!account.user || !supabase}
        onConfirm={async () => {
          const { error } = await supabase.rpc('delete_own_account')
          if (error) return text('error')
          await supabase.auth.signOut({ scope: 'local' }) // a conta já não existe: só limpa a sessão daqui
          window.location.hash = '#/'
          window.location.reload()
        }}
      />
    )
  }

  const hint = id === 'deleteAccount' && !account.user ? text('signedOut') : text('hint')
  return (
    <Row id={id} index={index} label={text('label')} hint={hint} soon={soon}>
      {control}
    </Row>
  )
}

// Ação que apaga algo: o botão abre uma janela que diz o que vai sumir e pede a confirmação.
// A janela é um <dialog> do navegador: prende o foco, fecha com Esc e começa no Cancelar.
// onConfirm pode devolver um texto de erro, que aparece na própria janela.
function DangerAction({ id, label, title, body, confirm, disabled = false, onConfirm }) {
  const { t } = useI18n()
  const dialog = useRef(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const open = () => {
    setError('')
    setBusy(false)
    dialog.current?.showModal()
  }
  const run = async () => {
    setBusy(true)
    setError('')
    const message = await onConfirm()
    if (message) {
      setError(message)
      setBusy(false)
    }
  }

  return (
    <>
      <button type="button" className="btn btn--ghost set__danger" disabled={disabled} onClick={open}>
        {label}
      </button>
      <dialog
        ref={dialog}
        className="set__dialog"
        aria-labelledby={`set-${id}-dialog`}
        aria-describedby={`set-${id}-dialog-text`}
        onClick={(e) => e.target === e.currentTarget && !busy && dialog.current.close()} // clicar fora fecha
      >
        <h2 className="set__dialog-title" id={`set-${id}-dialog`}>
          {title}
        </h2>
        <p className="set__dialog-text" id={`set-${id}-dialog-text`}>
          {body}
        </p>
        {error && (
          <p className="set__dialog-error" role="alert">
            {error}
          </p>
        )}
        <div className="set__dialog-actions">
          <button type="button" className="btn btn--ghost" disabled={busy} onClick={() => dialog.current.close()}>
            {t('settings.cancel')}
          </button>
          <button type="button" className="btn set__confirm" disabled={busy} onClick={run}>
            {confirm}
          </button>
        </div>
      </dialog>
    </>
  )
}

// Meta do dia: a mesma escolha das estatísticas (essa já funciona)
function GoalRow({ index }) {
  const { t, language } = useI18n()
  const [profile, refresh] = usePlayer()
  const goal = streakSummary(profile, Date.now()).goal
  const number = new Intl.NumberFormat(language)
  return (
    <Row id="goal" index={index} label={t('streak.goalTitle')} hint={t('streak.goalLead')} stack>
      <div className="streak__goal-list" role="group" aria-labelledby="set-goal">
        {XP.goals.map((g) => (
          <button
            key={g.id}
            type="button"
            className="streak__goal"
            aria-pressed={g.id === goal.id}
            onClick={() => {
              chooseGoal(g.id)
              refresh()
            }}
          >
            <span className="streak__goal-name">{t(`streak.goals.${g.id}`)}</span>
            <span className="streak__goal-xp">{t('streak.perDay', { xp: number.format(g.xp) })}</span>
            <span className="streak__goal-bonus">{t('streak.bonus', { xp: number.format(g.bonus) })}</span>
          </button>
        ))}
      </div>
    </Row>
  )
}
