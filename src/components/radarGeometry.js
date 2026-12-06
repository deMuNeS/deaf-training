import { SKILLS } from '../config.js'

// Geometria do radar, em unidades do viewBox (o SVG escala com a largura da tela).
// Fica separada porque o SVG e as partículas (canvas) desenham exatamente o mesmo gráfico.
// Mais largo que alto porque as pontas laterais precisam de espaço para os nomes.
export const W = 520
export const H = 460
export const CX = 260
export const CY = 236 // um pouco abaixo do meio: em cima há 1 rótulo, embaixo há 2
export const R = 140 // raio do nível 100%
export const LABEL_GAP = 16 // distância entre a ponta e o rótulo
export const RINGS = [0.25, 0.5, 0.75, 1]

// A primeira habilidade fica no topo; as outras seguem no sentido horário
export const angleOf = (i) => -Math.PI / 2 + (i * 2 * Math.PI) / SKILLS.length
export const pointAt = (i, r) => [CX + r * Math.cos(angleOf(i)), CY + r * Math.sin(angleOf(i))]

// Vértices de um pentágono do radar: radiusOf(skill) diz o raio de cada ponta
export const polygonOf = (radiusOf) => SKILLS.map((skill, i) => pointAt(i, radiusOf(skill)))
