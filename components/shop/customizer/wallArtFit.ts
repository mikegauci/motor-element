import { loadImageElement } from './helpers'
import type { PrintZone } from './placement'
import type { MockupPlacement } from './types'

const FIT_FILL = 0.96
const SAMPLE_WIDTH = 512
const ALPHA_THRESHOLD = 12

async function contentBounds(src: string) {
  const img = await loadImageElement(src)
  if (!img.naturalWidth || !img.naturalHeight) return null
  const w = SAMPLE_WIDTH
  const h = Math.max(1, Math.round((img.naturalHeight / img.naturalWidth) * SAMPLE_WIDTH))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(img, 0, 0, w, h)
  const data = ctx.getImageData(0, 0, w, h).data
  let minX = w
  let minY = h
  let maxX = -1
  let maxY = -1
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > ALPHA_THRESHOLD) {
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
  }
  if (maxX < 0) return null
  return {
    aspect: w / h,
    x: minX / w,
    y: minY / h,
    w: (maxX - minX + 1) / w,
    h: (maxY - minY + 1) / h,
  }
}

export async function fitPlacementToContent(
  src: string,
  zone: PrintZone,
  baseWidth: number,
  baseHeight: number,
): Promise<MockupPlacement | null> {
  const bounds = await contentBounds(src)
  if (!bounds) return null
  const zoneW = zone.widthPct * baseWidth
  const zoneH = zone.heightPct * baseHeight
  let artW = zoneW
  let artH = artW / bounds.aspect
  if (artH > zoneH) {
    artH = zoneH
    artW = artH * bounds.aspect
  }
  const scale = Math.min(
    2,
    (FIT_FILL * zoneW) / (artW * bounds.w),
    (FIT_FILL * zoneH) / (artH * bounds.h),
  )
  const offsetX = (bounds.x + bounds.w / 2 - 0.5) * artW * scale
  const offsetY = (bounds.y + bounds.h / 2 - 0.5) * artH * scale
  return {
    xPct: 0.5 - offsetX / zoneW,
    yPct: 0.5 - offsetY / zoneH,
    scale,
  }
}
