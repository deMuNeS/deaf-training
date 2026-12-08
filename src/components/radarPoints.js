import { SKILLS } from '../config.js'
import { CX, CY, R, RINGS, pointAt, polygonOf } from './radarGeometry.js'

// Transforma o radar em pontinhos. Cada ponto tem uma "casa" (hx, hy) para onde sempre volta.
// Função pura: os mesmos níveis geram sempre os mesmos pontos (sorteio com semente fixa).

export const TONE = { PRIMARY: 0, TEXT: 1, AMBER: 2 } // ciano (dados), cor do texto (grade) ou âmbar (o ponto de cada %)

// Gerador de números "aleatórios" com semente: o desenho sai igual a cada visita
function mulberry32(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// O ponto (x, y) está dentro do polígono? (teste do raio que cruza as bordas)
function inside(x, y, poly) {
  let hit = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]
    const [xj, yj] = poly[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit
  }
  return hit
}

export function sampleRadarPoints(levels) {
  const rand = mulberry32(5)
  const points = []
  const add = (x, y, tone, alpha, size) => points.push({ hx: x, hy: y, tone, alpha, size, rnd: rand() })

  // Pontos ao longo de uma linha, a cada "step" unidades (sem repetir o ponto final)
  const line = (a, b, step, tone, alpha, size, skipStart = 0) => {
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step))
    for (let k = skipStart; k < n; k++) add(a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n, tone, alpha, size)
  }
  const outline = (poly, step, tone, alpha, size) =>
    poly.forEach((a, i) => {
      const b = poly[(i + 1) % poly.length]
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.5) line(a, b, step, tone, alpha, size) // nível 0 = lado sem tamanho
    })

  // Pontos espalhados dentro de um polígono (grade com um leve tremor, para não parecer papel quadriculado)
  const fill = (poly, spacing, tone, alphaAt, size) => {
    for (let y = CY - R; y <= CY + R; y += spacing) {
      for (let x = CX - R; x <= CX + R; x += spacing) {
        const px = x + (rand() - 0.5) * spacing * 0.7
        const py = y + (rand() - 0.5) * spacing * 0.7
        if (inside(px, py, poly)) add(px, py, tone, alphaAt(px, py), size)
      }
    }
  }

  // Um pequeno aglomerado redondo (as bolinhas das pontas e o centro)
  const cluster = ([x, y], radius, count, tone, alpha, size) => {
    add(x, y, tone, alpha, size)
    for (let k = 0; k < count; k++) {
      const a = (k / count) * Math.PI * 2
      add(x + radius * Math.cos(a), y + radius * Math.sin(a), tone, alpha, size)
    }
  }

  const outer = polygonOf(() => R)
  const data = polygonOf((skill) => levels[skill.id] * R)
  const fromCenter = (x, y) => Math.min(1, Math.hypot(x - CX, y - CY) / R)

  // 1. Brilho de fundo: poeira ciano, mais forte no centro (no SVG era um degradê)
  fill(outer, 9, TONE.PRIMARY, (x, y) => 0.2 - 0.13 * fromCenter(x, y), 1.4)

  // 2. Grade: pentágonos de 25% a 100% e os eixos
  RINGS.forEach((ring) => {
    const outerRing = ring === 1
    outline(polygonOf(() => ring * R), outerRing ? 5 : 7, TONE.TEXT, outerRing ? 0.5 : 0.26, outerRing ? 1.8 : 1.5)
  })
  SKILLS.forEach((skill, i) => line([CX, CY], pointAt(i, R), 9, TONE.TEXT, 0.22, 1.4, 1))
  cluster([CX, CY], 2.2, 5, TONE.TEXT, 0.4, 1.6)

  // 3. Progresso: área cheia, contorno forte e as bolinhas de cada ponta
  fill(data, 6, TONE.PRIMARY, () => 0.5, 1.7)
  outline(data, 3.5, TONE.PRIMARY, 1, 2.1)
  SKILLS.forEach((skill, i) => {
    if (levels[skill.id]) cluster(pointAt(i, levels[skill.id] * R), 3.2, 7, TONE.AMBER, 1, 2.4)
  })

  return points
}
