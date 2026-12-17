import {
  PENDING_BACKGROUND_KEY,
  PENDING_GENERATION_KEY,
  SESSION_KEY,
} from '@/components/shop/customizer/constants'

const DESIGNS_KEY = 'motorelement-bundle-designs'
const HANDOFF_KEY = 'motorelement-bundle-handoff'
const MAX_DESIGNS = 3
const PREVIEW_KEYS = ['carImagePreview', 'customBackgroundImagePreview', 'tweakNotes']
const HEAVY_KEYS = ['carImageDataUrl', 'customBackgroundImageDataUrl']

export const BUNDLE_PARAM = 'bundle'

type StoredDesign = { ref: string; snapshot: Record<string, unknown> }

export type BundleHandoff = {
  id: string
  ref: string
  slug: string
  color: string
  size: string
}

function readJson<T>(key: string): T | null {
  try {
    const raw = sessionStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function readDesigns(): StoredDesign[] {
  const designs = readJson<StoredDesign[]>(DESIGNS_KEY)
  return Array.isArray(designs) ? designs : []
}

function writeDesigns(designs: StoredDesign[]) {
  let kept = designs.slice(-MAX_DESIGNS)
  while (kept.length > 0) {
    try {
      sessionStorage.setItem(DESIGNS_KEY, JSON.stringify(kept))
      return
    } catch {
      kept = kept.slice(1)
    }
  }
  try {
    sessionStorage.removeItem(DESIGNS_KEY)
  } catch {
    return
  }
}

function without(snapshot: Record<string, unknown>, keys: string[]) {
  const copy = { ...snapshot }
  for (const key of keys) delete copy[key]
  return copy
}

export function rememberBundleDesign(ref: string) {
  const current = readJson<Record<string, unknown>>(SESSION_KEY)
  if (!current) return
  const snapshot = without(current, PREVIEW_KEYS)
  const others = readDesigns().filter((design) => design.ref !== ref)
  const full = [...others, { ref, snapshot }]
  try {
    sessionStorage.setItem(DESIGNS_KEY, JSON.stringify(full.slice(-MAX_DESIGNS)))
  } catch {
    writeDesigns([...others, { ref, snapshot: without(snapshot, HEAVY_KEYS) }])
  }
}

export function hasBundleDesign(ref: string | null) {
  return !!ref && readDesigns().some((design) => design.ref === ref)
}

export function startBundleCustomize(handoff: Omit<BundleHandoff, 'id'>): string | null {
  const design = readDesigns().find((entry) => entry.ref === handoff.ref)
  if (!design) return null
  const id = Math.random().toString(36).slice(2, 10)
  const snapshot = { ...design.snapshot }
  if (typeof snapshot.carImageDataUrl === 'string') snapshot.carImagePreview = snapshot.carImageDataUrl
  if (typeof snapshot.customBackgroundImageDataUrl === 'string') {
    snapshot.customBackgroundImagePreview = snapshot.customBackgroundImageDataUrl
  }
  try {
    sessionStorage.removeItem(PENDING_GENERATION_KEY)
    sessionStorage.removeItem(PENDING_BACKGROUND_KEY)
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(snapshot))
    sessionStorage.setItem(HANDOFF_KEY, JSON.stringify({ ...handoff, id }))
  } catch {
    return null
  }
  return id
}

export function readBundleHandoff(slug: string): BundleHandoff | null {
  const id = new URLSearchParams(window.location.search).get(BUNDLE_PARAM)
  if (!id) return null
  const handoff = readJson<BundleHandoff>(HANDOFF_KEY)
  return handoff && handoff.id === id && handoff.slug === slug ? handoff : null
}
