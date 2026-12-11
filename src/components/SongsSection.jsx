import { useRef, useState } from 'react'
import { SONGS } from '../config.js'
import useReveal from '../hooks/useReveal.js'
import { useI18n } from '../i18n/I18nContext.jsx'
import { searchVideos, youtubeId } from '../songs/youtube.js'
import Icon from './Icon.jsx'

// Cifras e tabs: um campo de pesquisa só.
// A cifra (Cifra Club) e a tab (Songsterr) abrem no site deles, em outra aba.
// Os vídeos (aula ou a música) são pesquisados no YouTube e tocam aqui mesmo, só depois do clique.
export default function SongsSection() {
  const { t, language } = useI18n()
  const sectionRef = useRef(null)
  const inputRef = useRef(null)
  const playerRef = useRef(null)
  const requestRef = useRef(0) // só a pesquisa mais recente pode mostrar resultado
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState('lesson') // 'lesson' (aula) ou 'song' (a música)
  const [search, setSearch] = useState({ status: 'idle' }) // idle | loading | done | error
  const [video, setVideo] = useState(null) // o vídeo tocando: { id, title }
  useReveal(sectionRef)

  const text = query.trim()
  const hasKey = Boolean(SONGS.apiKey)
  const videoQuery = (words, type) => (type === 'lesson' ? `${words} ${t('songs.lessonQuery')}` : words)
  const youtubeLink = (words, type) => SONGS.youtubeUrl + encodeURIComponent(videoQuery(words, type))

  function play(next) {
    setVideo(next)
    // No celular a lista fica embaixo do player: sobe até ele
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    playerRef.current?.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' })
  }

  async function runSearch(words, type) {
    const id = ++requestRef.current
    setSearch({ status: 'loading', query: words, kind: type })
    try {
      const videos = await searchVideos(videoQuery(words, type), language)
      if (id === requestRef.current) setSearch({ status: 'done', query: words, kind: type, videos })
    } catch (error) {
      if (id === requestRef.current) setSearch({ status: 'error', query: words, kind: type, code: error.code })
    }
  }

  function onSubmit(event) {
    event.preventDefault()
    if (!text) {
      inputRef.current?.focus()
      return
    }
    // Link do YouTube colado: toca direto, sem pesquisar
    const id = youtubeId(text)
    if (id) {
      play({ id, title: t('songs.pasted') })
      return
    }
    if (!hasKey) {
      window.open(youtubeLink(text, kind), '_blank', 'noopener,noreferrer')
      return
    }
    runSearch(text, kind)
  }

  // Trocar entre aula e música refaz a pesquisa que já está na tela
  function pickKind(next) {
    setKind(next)
    if (hasKey && search.status !== 'idle' && search.kind !== next) runSearch(search.query, next)
  }

  const videos = search.status === 'done' ? search.videos : []
  let status = ''
  if (search.status === 'loading') status = t('songs.searching')
  else if (search.status === 'done') status = videos.length ? t('songs.found', { q: search.query }) : t('songs.none', { q: search.query })
  else if (search.status === 'error') status = t(search.code === 'limit' ? 'songs.limit' : 'songs.failed')

  return (
    <section className="songs" ref={sectionRef} aria-labelledby="songs-title">
      <div className="container songs__inner">
        <div className="songs__side">
          <h2 className="songs__title" id="songs-title" data-reveal="">
            {t('songs.title')}
          </h2>
          <p className="songs__lead" data-reveal="" style={{ '--reveal-delay': '100ms' }}>
            {t('songs.lead')}
          </p>

          <form className="songs__form" role="search" onSubmit={onSubmit} data-reveal="" style={{ '--reveal-delay': '200ms' }}>
            <label className="songs__label" htmlFor="songs-query">
              {t('songs.queryLabel')}
            </label>
            <div className="songs__bar">
              <Icon name="search" size={20} />
              <input
                ref={inputRef}
                id="songs-query"
                type="search"
                value={query}
                maxLength={120}
                autoComplete="off"
                enterKeyHint="search"
                placeholder={t('songs.queryHint')}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>

            <div className="songs__label" id="songs-kind">
              {t('songs.kindLabel')}
            </div>
            <div className="songs__row">
              <div className="scl__seg seg" role="group" aria-labelledby="songs-kind">
                {['lesson', 'song'].map((value) => (
                  <button key={value} type="button" className="scl__chip" aria-pressed={kind === value} onClick={() => pickKind(value)}>
                    {t(`songs.${value}`)}
                  </button>
                ))}
              </div>
              <button type="submit" className="btn btn--primary songs__go">
                <Icon name="play" size={18} />
                {hasKey ? t('songs.search') : t('songs.searchOut')}
              </button>
            </div>

            {/* Cifra e tab: links de verdade (dá para abrir com o botão do meio, copiar etc.) */}
            <ul className="songs__out">
              <li>
                <a className="songs__site" href={SONGS.chordsUrl + encodeURIComponent(text)} target="_blank" rel="noopener noreferrer">
                  <span className="songs__site-what">{t('songs.chords')}</span>
                  <span className="songs__site-where">Cifra Club</span>
                  <Icon name="external" size={18} />
                  <span className="sr-only">{t('songs.newTab')}</span>
                </a>
              </li>
              <li>
                <a className="songs__site" href={SONGS.tabsUrl + encodeURIComponent(text)} target="_blank" rel="noopener noreferrer">
                  <span className="songs__site-what">{t('songs.tabs')}</span>
                  <span className="songs__site-where">Songsterr</span>
                  <Icon name="external" size={18} />
                  <span className="sr-only">{t('songs.newTab')}</span>
                </a>
              </li>
            </ul>
          </form>
        </div>

        <div className="songs__stage" data-reveal="" style={{ '--reveal-delay': '150ms' }}>
          {/* O player só é criado depois do clique: antes disso nada do YouTube carrega e nada toca */}
          <div className="songs__player" ref={playerRef}>
            {video ? (
              <iframe
                key={video.id}
                src={`${SONGS.embedUrl}${video.id}?autoplay=1&rel=0`}
                title={t('songs.playerTitle', { title: video.title })}
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
              />
            ) : (
              <div className="songs__empty">
                <Icon name="play" size={28} />
                <p>{hasKey ? t('songs.empty') : t('songs.emptyNoKey')}</p>
              </div>
            )}
          </div>

          <p className="songs__status" role="status">
            {status}
            {search.status === 'error' && (
              <>
                {' '}
                <a href={youtubeLink(search.query, search.kind)} target="_blank" rel="noopener noreferrer">
                  {t('songs.openYoutube')}
                  <span className="sr-only"> {t('songs.newTab')}</span>
                </a>
              </>
            )}
          </p>

          {videos.length > 0 && (
            <ul className="songs__list">
              {videos.map((v) => (
                <li key={v.id}>
                  <button type="button" className="songs__video" aria-current={video?.id === v.id || undefined} onClick={() => play(v)}>
                    <img src={v.thumb} alt="" width="320" height="180" loading="lazy" />
                    <span className="songs__video-text">
                      <span className="songs__video-title">{v.title}</span>
                      <span className="songs__video-channel">{v.channel}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  )
}
