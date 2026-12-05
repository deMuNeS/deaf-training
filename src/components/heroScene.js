// Gera a cidade do hero só com números (sem imagens). Inspirada no moodboard:
// torres e domos ao fundo, luz ciano nas torres, janelas âmbar, fumaça e telhados escuros na frente.
// Usa um gerador pseudoaleatório com semente: a cena é sempre a mesma, a cada carregamento.

export const SCENE_W = 1600
export const SCENE_H = 900
export const BASE_Y = 740 // linha onde os prédios do fundo "nascem"
export const FOCUS_X = 1100 // onde fica a torre principal; em telas estreitas o enquadramento centraliza aqui

function mulberry32(seed) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const n = (v) => Math.round(v * 10) / 10 // 1 casa decimal, para o SVG não ficar enorme

// Silhueta de um prédio, do chão (base) até o topo, como trecho de caminho SVG
function building(x, w, top, base, style, rand) {
  const r = x + w
  const cx = x + w / 2
  switch (style) {
    case 'spire': {
      const h = 40 + rand() * 60
      return `M${n(x)} ${n(base)}V${n(top)}H${n(x + w * 0.3)}L${n(cx)} ${n(top - h)}L${n(x + w * 0.7)} ${n(top)}H${n(r)}V${n(base)}Z`
    }
    case 'dome': {
      const rr = w * 0.42
      const ry = rr * 0.9
      return (
        `M${n(x)} ${n(base)}V${n(top)}H${n(cx - rr)}A${n(rr)} ${n(ry)} 0 0 1 ${n(cx + rr)} ${n(top)}H${n(r)}V${n(base)}Z` +
        `M${n(cx - 1.6)} ${n(top - ry + 2)}V${n(top - ry - 24)}H${n(cx + 1.6)}V${n(top - ry + 2)}Z`
      )
    }
    case 'gable': {
      const h = w * 0.45
      return `M${n(x)} ${n(base)}V${n(top)}L${n(cx)} ${n(top - h)}L${n(r)} ${n(top)}V${n(base)}Z`
    }
    case 'stepped': {
      const w2 = w * 0.7
      const x2 = x + (w - w2) / 2
      const h2 = 30 + rand() * 50
      const w3 = w2 * 0.55
      const x3 = x + (w - w3) / 2
      const h3 = 24 + rand() * 30
      return (
        `M${n(x)} ${n(base)}V${n(top)}H${n(x2)}V${n(top - h2)}H${n(x2 + w2)}V${n(top)}H${n(r)}V${n(base)}Z` +
        `M${n(x3)} ${n(top - h2)}V${n(top - h2 - h3)}H${n(x3 + w3)}V${n(top - h2)}Z`
      )
    }
    default: // flat, com uma chaminé
      return `M${n(x)} ${n(base)}V${n(top)}H${n(x + w * 0.6)}V${n(top - 20)}H${n(x + w * 0.7)}V${n(top)}H${n(r)}V${n(base)}Z`
  }
}

export function buildScene() {
  const rand = mulberry32(2026)
  const range = (a, b) => a + rand() * (b - a)
  const pickOne = (list) => list[Math.floor(rand() * list.length)]

  // Estrelas: quadradinhos (um aceno ao pixel art que vem depois), mais densas no alto
  const stars = []
  for (let i = 0; i < 170; i++) {
    stars.push({
      x: n(range(0, SCENE_W)),
      y: n(Math.pow(rand(), 1.7) * 540),
      size: pickOne([1.4, 1.4, 2, 2, 2.8]),
      opacity: n(range(0.25, 0.9)),
      twinkle: rand() < 0.2,
      delay: n(range(0, 6)),
      duration: n(range(3, 7)),
    })
  }

  // Camada de trás: prédios azulados e claros (perspectiva atmosférica)
  let farPath = ''
  let stripCore = ''
  let stripGlow = ''
  const addFar = (x, w, top, style) => {
    farPath += building(x, w, top, BASE_Y + 20, style, rand)
    // Faixa de luz ciano nas torres mais altas
    if (BASE_Y - top > 260 && rand() < 0.6) {
      const sx = x + w / 2
      const sy = top + 18
      const len = range(60, 160)
      stripCore += `M${n(sx - 1.3)} ${n(sy)}h2.6v${n(len)}h-2.6Z`
      stripGlow += `M${n(sx - 5)} ${n(sy)}h10v${n(len)}h-10Z`
    }
  }
  // Marcos fixos: domo à esquerda, torre da ponte, torre azul à direita
  addFar(300, 140, 380, 'dome')
  addFar(690, 46, 250, 'spire')
  addFar(1400, 56, 290, 'spire')
  addFar(1500, 90, 400, 'gable')
  for (let x = -60; x < 1700; ) {
    const w = range(48, 118)
    const nearTower = x + w > 1010 && x < 1190 // deixa o espaço da torre principal livre
    if (!nearTower) addFar(x, w, BASE_Y - range(130, 400), pickOne(['flat', 'spire', 'gable', 'stepped', 'flat', 'dome']))
    x += w + range(-6, 10)
  }

  // Camada do meio: prédios escuros com janelas âmbar
  let midPath = ''
  const windows = { dim: '', mid: '', bright: '', flicker: '' }
  for (let x = -40; x < 1680; ) {
    const w = range(58, 130)
    const top = 765 - range(90, 270)
    midPath += building(x, w, top, 800, pickOne(['flat', 'flat', 'gable', 'stepped', 'spire', 'dome']), rand)
    const cols = Math.max(2, Math.floor((w - 16) / 15))
    const x0 = x + (w - cols * 15 + 6) / 2
    for (let y = top + 16; y < 735; y += 21) {
      for (let c = 0; c < cols; c++) {
        if (rand() > 0.17) continue
        const key = rand() < 0.14 ? 'flicker' : rand() < 0.3 ? 'bright' : rand() < 0.6 ? 'mid' : 'dim'
        windows[key] += `M${n(x0 + c * 15)} ${n(y)}h5v8h-5Z`
      }
    }
    x += w + range(-12, 6)
  }

  // Telhados da frente, quase pretos (chaminés e águas)
  let roofs = 'M-100 1000'
  let rx = -100
  while (rx < 1700) {
    const w = range(60, 160)
    const h = range(805, 855)
    roofs += `V${n(h)}`
    const kind = rand()
    if (kind < 0.3) roofs += `L${n(rx + w / 2)} ${n(h - range(18, 34))}L${n(rx + w)} ${n(h)}`
    else if (kind < 0.55) roofs += `H${n(rx + w * 0.3)}V${n(h - range(28, 52))}h${n(range(10, 16))}V${n(h)}H${n(rx + w)}`
    else roofs += `H${n(rx + w)}`
    rx += w
  }
  roofs += 'V1000Z'

  return { stars, farPath, stripCore, stripGlow, midPath, windows, roofs }
}
