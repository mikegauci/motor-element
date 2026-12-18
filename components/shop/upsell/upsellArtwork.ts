import {
  buildMockupThumbnail,
  buildPrintAreaPng,
  loadImageElement,
} from '@/components/shop/customizer/helpers'
import { getBlankMockupImage, getMockupPrintZone } from '@/components/shop/customizer/constants'
import type { Placement } from '@/components/shop/customizer/placement'
import { fitPlacementToContent } from '@/components/shop/customizer/wallArtFit'
import { isWallArt } from '@/lib/shop/wallArt'
import { directUpload } from '@/lib/uploads/directUpload'

const CENTERED = { xPct: 0.5, yPct: 0.5, scale: 1 }
const SCAN_SIZE = 256
const trimmedCache = new Map<string, Promise<string>>()

function alphaBounds(img: HTMLImageElement) {
  const ratio = Math.min(1, SCAN_SIZE / Math.max(img.naturalWidth, img.naturalHeight))
  const w = Math.max(1, Math.round(img.naturalWidth * ratio))
  const h = Math.max(1, Math.round(img.naturalHeight * ratio))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(img, 0, 0, w, h)
  const { data } = ctx.getImageData(0, 0, w, h)
  let minX = w
  let minY = h
  let maxX = -1
  let maxY = -1
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 8) {
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
  }
  if (maxX < 0) return { x: 0, y: 0, w: img.naturalWidth, h: img.naturalHeight }
  const pad = 1
  const x = Math.max(0, (minX - pad) / ratio)
  const y = Math.max(0, (minY - pad) / ratio)
  return {
    x,
    y,
    w: Math.min(img.naturalWidth, (maxX + 1 + pad) / ratio) - x,
    h: Math.min(img.naturalHeight, (maxY + 1 + pad) / ratio) - y,
  }
}

async function trimToContent(src: string): Promise<string> {
  const img = await loadImageElement(src)
  const box = alphaBounds(img)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(box.w)
  canvas.height = Math.round(box.h)
  canvas.getContext('2d')!.drawImage(img, box.x, box.y, box.w, box.h, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/png')
}

function rememberTrim(src: string, pending: Promise<string>) {
  if (trimmedCache.size >= 3) trimmedCache.delete(trimmedCache.keys().next().value!)
  trimmedCache.set(src, pending)
  pending.catch(() => trimmedCache.delete(src))
  return pending
}

export function trimmedArtwork(src: string): Promise<string> {
  return trimmedCache.get(src) ?? rememberTrim(src, trimToContent(src))
}

// Decode the local print while it uploads. Use the same trimmed artwork for
// thumbnails and subsequent print exports without downloading it again.
export function prepareArtwork(blob: Blob, upload: Promise<string | undefined>) {
  const local = URL.createObjectURL(blob)
  const pending = trimToContent(local).finally(() => URL.revokeObjectURL(local))
  pending.catch(() => {}) // A later request can retry via the uploaded URL.
  void upload.then((url) => {
    if (url) rememberTrim(url, pending)
  }).catch(() => {})
  return pending
}

function blankFor(productType: string, color: string, size: string) {
  return getBlankMockupImage(productType, color, 'front', size)
}

export async function artworkPlacement(
  productType: string,
  color: string,
  size: string,
  artworkSrc: string,
): Promise<Placement> {
  if (!isWallArt(productType)) return CENTERED
  const blank = blankFor(productType, color, size)
  if (!blank) return CENTERED
  const base = await loadImageElement(blank)
  const fitted = await fitPlacementToContent(
    artworkSrc,
    getMockupPrintZone(productType, 'front', size),
    base.naturalWidth || 1,
    base.naturalHeight || 1,
  )
  return fitted ?? CENTERED
}

// The stock grey tee is Sport Grey. Shade only the fabric layer for Dark
// Heather, retaining the white studio background and the original print colors.
let heatherBlank: Promise<string> | undefined
async function renderHeatherBlank(src: string) {
  const img = await loadImageElement(src)
  const canvas = document.createElement('canvas')
  canvas.width = 800
  canvas.height = Math.round(800 * img.naturalHeight / img.naturalWidth)
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height)
  for (let i = 0; i < pixels.data.length; i += 4) {
    for (let channel = i; channel < i + 3; channel++) {
      const value = pixels.data[channel]
      pixels.data[channel] = value <= 200 ? value * 0.4 : 80 + (value - 200) * 3.2
    }
  }
  ctx.putImageData(pixels, 0, 0)
  return canvas.toDataURL()
}

export async function renderMockup(
  productType: string,
  color: string,
  size: string,
  artworkSrc: string,
  placement: Placement = CENTERED,
): Promise<Blob> {
  const blank = blankFor(productType, color, size)
  if (!blank) throw new Error(`No mockup for ${productType}`)
  const base = productType === 't-shirt' && color === 'Dark Heather'
    ? await (heatherBlank ??= renderHeatherBlank(blank).catch((error) => {
        heatherBlank = undefined
        throw error
      }))
    : blank
  return buildMockupThumbnail(base, artworkSrc, placement, productType, 'front', null, size, 800)
}

export function renderPrintFile(
  productType: string,
  size: string,
  artworkSrc: string,
  placement: Placement,
): Promise<Blob> {
  return buildPrintAreaPng(artworkSrc, placement, productType, 'front', null, null, size)
}

export async function uploadAsset(kind: 'print' | 'thumbnail', blob: Blob, designId: string): Promise<string> {
  const target = await directUpload(
    '/api/uploads',
    { kind, designId },
    blob,
    kind === 'thumbnail' ? 'image/jpeg' : 'image/png',
  )
  const url = target.ref ?? target.publicUrl
  if (!url) throw new Error('Upload returned no URL')
  return url
}
