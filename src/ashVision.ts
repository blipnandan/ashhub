import type { Grade, Material } from './types'

const ROI_SIZE = 160
const D65_XN = 0.95047
const D65_YN = 1.00000
const D65_ZN = 1.08883

const ASH_CLUSTERS = [
  { grade: 'A' as Grade, label: 'Grade A (Pozzolanic Cement / RMC)', l: 63.0, a: 0.0, b: -0.4, sl: 12.0, sa: 2.8, sb: 3.6 },
  { grade: 'B' as Grade, label: 'Grade B (Bricks / Blocks / Pavers)', l: 46.5, a: -0.2, b: 1.6, sl: 11.5, sa: 2.8, sb: 3.8 },
  { grade: 'C' as Grade, label: 'Grade C (Engineered Fill / Road Base)', l: 23.6, a: -1.0, b: 0.2, sl: 11.5, sa: 2.8, sb: 3.8 },
]

const BAGASSE_CLUSTERS = [
  { grade: 'A' as Grade, label: 'Prime Dry Bagasse', l: 60.2, a: 2.7, b: 13.8, sl: 14.0, sa: 4.2, sb: 8.5 },
  { grade: 'C' as Grade, label: 'Damp/Dark Bagasse', l: 48.0, a: 0.2, b: 9.2, sl: 14.0, sa: 3.8, sb: 6.0 },
]

function srgbToLinear(c: number): number {
  const v = c / 255
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
}

function labPivot(t: number): number {
  return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116
}

function rgbToLab(r: number, g: number, b: number) {
  const lr = srgbToLinear(r)
  const lg = srgbToLinear(g)
  const lb = srgbToLinear(b)
  const x = 0.4124564 * lr + 0.3575761 * lg + 0.1804375 * lb
  const y = 0.2126729 * lr + 0.7151522 * lg + 0.0722149 * lb
  const z = 0.0193339 * lr + 0.1191920 * lg + 0.9503041 * lb
  const fx = labPivot(x / D65_XN)
  const fy = labPivot(y / D65_YN)
  const fz = labPivot(z / D65_ZN)
  return {
    l: Math.max(0, Math.min(100, 116 * fy - 16)),
    a: 500 * (fx - fy),
    b: 200 * (fy - fz),
  }
}

function matchPixel(material: Material, l: number, a: number, b: number) {
  if (material === 'ash') {
    if (l < 10 || l > 82 || Math.hypot(a, b) > 8.5) return { matched: false, idx: -1 }
    let best = Infinity
    let idx = -1
    for (let i = 0; i < ASH_CLUSTERS.length; i += 1) {
      const c = ASH_CLUSTERS[i]
      const d2 = ((l - c.l) / c.sl) ** 2 + ((a - c.a) / c.sa) ** 2 + ((b - c.b) / c.sb) ** 2
      if (d2 < best) {
        best = d2
        idx = i
      }
    }
    return { matched: best <= 7.5, idx }
  }

  if (l < 18 || l > 84 || b < 4.5 || a < -5.5 || a > 12.5) return { matched: false, idx: -1 }
  let best = Infinity
  let idx = -1
  for (let i = 0; i < BAGASSE_CLUSTERS.length; i += 1) {
    const c = BAGASSE_CLUSTERS[i]
    const d2 = ((l - c.l) / c.sl) ** 2 + ((a - c.a) / c.sa) ** 2 + ((b - c.b) / c.sb) ** 2
    if (d2 < best) {
      best = d2
      idx = i
    }
  }
  return { matched: best <= 8.5, idx }
}

export type AnalyzedPhotoResult = {
  recognized: boolean
  material: Material
  grade: Grade
  gradeLabel: string
  matchPercent: number
  lightnessL: number
  edgeTexture: number
  glossPercent: number
  capturedAt: string
  photoDataUrl: string
}

export function stampAndExportPhoto(
  source: HTMLVideoElement | HTMLImageElement,
  sourceWidth: number,
  sourceHeight: number,
  meta: { grade: Grade; matchPercent: number; lightnessL: number; capturedAt: string },
): string {
  const outW = 400
  const outH = 300
  const canvas = document.createElement('canvas')
  canvas.width = outW
  canvas.height = outH
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''

  // Center-crop to 4:3
  const targetAspect = outW / outH
  const srcAspect = sourceWidth / sourceHeight
  let sx = 0
  let sy = 0
  let sw = sourceWidth
  let sh = sourceHeight
  if (srcAspect > targetAspect) {
    sw = Math.round(sourceHeight * targetAspect)
    sx = Math.round((sourceWidth - sw) / 2)
  } else {
    sh = Math.round(sourceWidth / targetAspect)
    sy = Math.round((sourceHeight - sh) / 2)
  }

  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, outW, outH)

  // Burn telemetry stamp bar on bottom edge
  const stampDate = new Date(meta.capturedAt).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
  ctx.fillStyle = 'rgba(18, 22, 20, 0.84)'
  ctx.fillRect(0, outH - 28, outW, 28)
  ctx.fillStyle = '#ede6d3'
  ctx.font = '600 11px "IBM Plex Mono", monospace'
  ctx.fillText(
    `GRADE ${meta.grade} | ${meta.matchPercent.toFixed(0)}% MATCH | L* ${meta.lightnessL.toFixed(1)} | ${stampDate}`,
    8,
    outH - 10,
  )

  return canvas.toDataURL('image/jpeg', 0.78)
}

export function analyzeAndStampSample(
  source: HTMLVideoElement | HTMLImageElement,
  sourceWidth: number,
  sourceHeight: number,
  material: Material,
): AnalyzedPhotoResult {
  const roiCanvas = document.createElement('canvas')
  roiCanvas.width = ROI_SIZE
  roiCanvas.height = ROI_SIZE
  const ctx = roiCanvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) {
    throw new Error('Canvas unavailable in this browser.')
  }

  const side = Math.round(Math.min(sourceWidth, sourceHeight) * 0.56)
  const sx = Math.max(0, Math.round((sourceWidth - side) / 2))
  const sy = Math.max(0, Math.round((sourceHeight - side) / 2))
  ctx.drawImage(source, sx, sy, side, side, 0, 0, ROI_SIZE, ROI_SIZE)

  const { data } = ctx.getImageData(0, 0, ROI_SIZE, ROI_SIZE)
  const total = ROI_SIZE * ROI_SIZE
  const lMap = new Float32Array(total)

  let rawLSum = 0
  let matchedCount = 0
  let matchedLSum = 0
  let brightCount = 0
  const counts = [0, 0, 0]

  for (let i = 0, p = 0; p < total; i += 4, p += 1) {
    const r = data[i]
    const g = data[i + 1]
    const b = data[i + 2]
    const lab = rgbToLab(r, g, b)
    lMap[p] = lab.l
    rawLSum += lab.l

    const m = matchPixel(material, lab.l, lab.a, lab.b)
    if (m.matched) {
      matchedCount += 1
      matchedLSum += lab.l
      if (m.idx >= 0 && m.idx < counts.length) counts[m.idx] += 1
    }

    const maxC = Math.max(r, g, b)
    const minC = Math.min(r, g, b)
    if (maxC >= 236 && maxC - minC < 34) brightCount += 1
  }

  const rawL = rawLSum / total
  const lStar = matchedCount >= total * 0.25 ? matchedLSum / matchedCount : rawL

  let edgeSum = 0
  let edgeSamples = 0
  let spikeCount = 0
  for (let y = 0; y < ROI_SIZE - 1; y += 1) {
    const row = y * ROI_SIZE
    for (let x = 0; x < ROI_SIZE - 1; x += 1) {
      const idx = row + x
      const cur = lMap[idx]
      edgeSum += (Math.abs(cur - lMap[idx + 1]) + Math.abs(cur - lMap[idx + ROI_SIZE])) * 0.5
      edgeSamples += 1
      if (cur > Math.max(82, rawL + 20)) spikeCount += 1
    }
  }

  const edgeTexture = Number(Math.max(0, Math.min(100, (edgeSum / edgeSamples) * 4.5)).toFixed(1))
  const glossPercent = Number(Math.max(0, Math.min(100, (Math.max(brightCount, spikeCount) / total) * 100)).toFixed(1))
  const matchPercent = Number(Math.max(0, Math.min(100, (matchedCount / total) * 100)).toFixed(1))
  const lightnessL = Number(lStar.toFixed(1))

  let grade: Grade = 'C'
  let gradeLabel = 'Grade C (Engineered Fill / Road Base)'
  let recognized = false

  if (material === 'ash') {
    recognized = matchPercent >= 55 && edgeTexture >= 1.2
    if (lightnessL >= 54 && edgeTexture <= 32 && glossPercent <= 5) {
      grade = 'A'
      gradeLabel = ASH_CLUSTERS[0].label
    } else if (lightnessL >= 36 && edgeTexture <= 48 && glossPercent <= 11) {
      grade = 'B'
      gradeLabel = ASH_CLUSTERS[1].label
    }
  } else {
    recognized = matchPercent >= 45 && edgeTexture >= 5.0
    if (lightnessL >= 46 && glossPercent <= 6.5) {
      grade = 'A'
      gradeLabel = BAGASSE_CLUSTERS[0].label
    } else {
      grade = 'C'
      gradeLabel = BAGASSE_CLUSTERS[1].label
    }
  }

  const capturedAt = new Date().toISOString()
  const photoDataUrl = stampAndExportPhoto(source, sourceWidth, sourceHeight, {
    grade,
    matchPercent,
    lightnessL,
    capturedAt,
  })

  return {
    recognized,
    material,
    grade,
    gradeLabel,
    matchPercent,
    lightnessL,
    edgeTexture,
    glossPercent,
    capturedAt,
    photoDataUrl,
  }
}
