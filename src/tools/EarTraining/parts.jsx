import { useEffect, useRef } from 'react'
import Icon from '../../components/Icon.jsx'
import { useI18n } from '../../i18n/I18nContext.jsx'
import { UNLOCK } from '../../music/ear.js'
import { scrollToElement } from '../../scroll/smoothScroll.js'

// Pedaços repetidos entre os exercícios de ouvido.
// prefix: a parte dos textos do exercício em src/i18n (ear.<prefix>.*)
// label(item): { name, alt, full } = nome curto no botão, nome alternativo (ex.: o bemol) e nome completo

// Escolher os itens do treino: automático (vai liberando) ou à mão
export function ItemPicker({ prefix, allItems, label, settings, update, presets = [] }) {
  const { t } = useI18n()
  const { pick, custom } = settings
  const toggle = (item) => {
    const has = custom.includes(item)
    if (has && custom.length <= 2) return // pelo menos 2, senão não tem o que comparar
    update({ custom: has ? custom.filter((i) => i !== item) : [...custom, item] })
  }

  return (
    <div className="ear__picker">
      <div className="fbt__range seg" role="group" aria-label={t(`ear.${prefix}.pickLabel`)}>
        <span aria-hidden="true">{t(`ear.${prefix}.pickLabel`)}</span>
        {['auto', 'custom'].map((p) => (
          <button key={p} type="button" className="fbt__chip" aria-pressed={pick === p} onClick={() => update({ pick: p })}>
            {t(p === 'auto' ? 'ear.pickAuto' : 'ear.pickCustom')}
          </button>
        ))}
      </div>
      {pick === 'custom' && (
        <>
          <div className="ear__pick-items" role="group" aria-label={t(`ear.${prefix}.pickLabel`)} style={{ '--count': allItems.length, '--cols': Math.ceil(allItems.length / 2) }}>
            {allItems.map((item) => (
              <button
                key={item}
                type="button"
                className="fbt__chip"
                aria-pressed={custom.includes(item)}
                aria-label={label(item).full}
                onClick={() => toggle(item)}
              >
                {label(item).name}
              </button>
            ))}
          </div>
          <div className="ear__presets">
            {presets.map((preset) => (
              <button key={preset.id} type="button" className="ear__preset" onClick={() => update({ custom: preset.items })}>
                {t(`ear.${prefix}.presets.${preset.id}`)}
              </button>
            ))}
            <span className="ear__muted">{t('ear.minTwo')}</span>
          </div>
        </>
      )}
    </div>
  )
}

// Itens em jogo, o próximo a entrar e as últimas respostas (uma bolinha por resposta)
export function UnlockLevel({ prefix, label, items, coming, recent, custom }) {
  const { t } = useI18n()
  if (custom) {
    return (
      <div className="ear__level">
        <p className="ear__muted">{t(`ear.${prefix}.customHint`)}</p>
      </div>
    )
  }
  const last = recent.slice(-UNLOCK.window)
  const right = last.filter(Boolean).length
  return (
    <div className="ear__level">
      <p>{t(`ear.${prefix}.inPlay`, { items: items.map((item) => label(item).name).join(', ') })}</p>
      {coming != null ? (
        <>
          <p className="ear__muted">
            {t(`ear.${prefix}.nextUp`, {
              item: label(coming).full,
              need: Math.ceil(UNLOCK.window * UNLOCK.accuracy),
              window: UNLOCK.window,
            })}
          </p>
          <div className="ear__recent" role="img" aria-label={t('ear.recent', { right, total: last.length })}>
            {Array.from({ length: UNLOCK.window }, (_, i) => (
              <span key={i} data-state={i < last.length ? (last[i] ? 'right' : 'wrong') : undefined} />
            ))}
          </div>
        </>
      ) : (
        <p className="ear__muted">{t(`ear.${prefix}.allIn`)}</p>
      )}
    </div>
  )
}

// Botão redondo de ouvir e a frase da vez (pergunta, acerto ou erro)
export function EarStage({ started, waiting, tone, prompt, onPlay }) {
  const { t } = useI18n()
  const stageRef = useRef(null)

  // Ao começar, se o palco estiver lá embaixo (no celular), rola até ele: botão e respostas cabem na tela
  useEffect(() => {
    if (!started) return
    const stage = stageRef.current
    const headerH = document.querySelector('.header')?.offsetHeight ?? 0
    if (stage.getBoundingClientRect().top > window.innerHeight * 0.4) scrollToElement(stage, -(headerH + 12))
  }, [started])

  return (
    <div className="ear__stage" data-tone={tone} ref={stageRef}>
      <button
        type="button"
        className="ear__play"
        data-waiting={waiting || undefined}
        onClick={onPlay}
        aria-label={started ? t('ear.replay') : t('ear.start')}
      >
        <Icon name={started ? 'sound' : 'play'} size={34} />
      </button>
      <span className="ear__play-label" aria-hidden="true">
        {started ? t('ear.replay') : t('ear.start')}
      </span>
      <p className="fbt__prompt ear__prompt">{prompt}</p>
    </div>
  )
}

// Ligar o microfone: a explicação vem antes, e o pedido só sai quando a pessoa aperta
export function MicBlock({ text, mic, onStart }) {
  const { t } = useI18n()
  return (
    <div className="scl__mic ear__mic">
      <p className="scl__hint">{text}</p>
      {mic === 'denied' && <p className="scl__error">{t('tuner.micDenied')}</p>}
      {mic === 'error' && <p className="scl__error">{t('tuner.micError')}</p>}
      {mic === 'unsupported' && <p className="scl__error">{t('tuner.micUnsupported')}</p>}
      {mic !== 'unsupported' && (
        <button type="button" className="btn btn--primary" onClick={onStart} disabled={mic === 'starting'}>
          <Icon name="mic" size={20} />
          {mic === 'starting' ? t('tuner.micStarting') : t('tuner.micStart')}
        </button>
      )}
    </div>
  )
}
