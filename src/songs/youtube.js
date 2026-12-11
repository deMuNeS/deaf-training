import { SONGS } from '../config.js'

// Pega o código do vídeo de um link do YouTube (youtube.com/watch?v=…, youtu.be/…, /shorts/…, /embed/…).
// Devolve null se o texto não for um link de vídeo.
export function youtubeId(text) {
  let url
  try {
    url = new URL(text.trim())
  } catch {
    return null
  }
  const host = url.hostname.replace(/^(www|m|music)\./, '')
  let id = null
  if (host === 'youtu.be') id = url.pathname.slice(1)
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    id = url.searchParams.get('v') ?? url.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1] ?? null
  }
  return id && /^[\w-]{11}$/.test(id) ? id : null
}

// A API devolve os títulos com códigos de HTML (&amp;, &#39;): aqui viram texto normal
function plainText(html) {
  return new DOMParser().parseFromString(html, 'text/html').documentElement.textContent
}

// Pesquisas já feitas nesta visita: repetir não gasta a cota diária da chave
const cache = new Map()

// Pesquisa vídeos no YouTube. Erro com code 'limit' quando a cota do dia acabou.
export async function searchVideos(query, language) {
  const key = `${language}|${query.toLowerCase()}`
  if (cache.has(key)) return cache.get(key)

  const params = new URLSearchParams({
    part: 'snippet',
    type: 'video',
    videoEmbeddable: 'true', // só os que deixam tocar em outro site
    safeSearch: 'moderate',
    maxResults: String(SONGS.results),
    relevanceLanguage: language.slice(0, 2),
    q: query,
    key: SONGS.apiKey,
  })
  const response = await fetch(`${SONGS.searchApi}?${params}`)
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    const reason = body?.error?.errors?.[0]?.reason
    const error = new Error(reason ?? `HTTP ${response.status}`)
    error.code = reason === 'quotaExceeded' || reason === 'dailyLimitExceeded' ? 'limit' : 'failed'
    throw error
  }
  const data = await response.json()
  const videos = (data.items ?? [])
    .filter((item) => item.id?.videoId)
    .map((item) => ({
      id: item.id.videoId,
      title: plainText(item.snippet.title),
      channel: plainText(item.snippet.channelTitle),
      thumb: item.snippet.thumbnails?.medium?.url ?? item.snippet.thumbnails?.default?.url,
    }))
  cache.set(key, videos)
  return videos
}
