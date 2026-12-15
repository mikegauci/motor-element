type EnclosedWhiteRegion = { pixels: Int32Array }

const NEAR_WHITE_MIN = 248
const MIN_REGION_PX = 12
const GUIDE_BACKGROUND_MAX = 128

function isOpaqueNearWhite(rgba: Buffer, p: number): boolean {
  const i = p * 4
  return (
    rgba[i + 3] > 0 &&
    rgba[i] >= NEAR_WHITE_MIN &&
    rgba[i + 1] >= NEAR_WHITE_MIN &&
    rgba[i + 2] >= NEAR_WHITE_MIN
  )
}

export function findEnclosedWhiteRegions(rgba: Buffer, width: number, height: number): EnclosedWhiteRegion[] {
  const total = width * height
  const seen = new Uint8Array(total)
  const regions: EnclosedWhiteRegion[] = []
  const stack = new Int32Array(total)

  for (let start = 0; start < total; start++) {
    if (seen[start] || !isOpaqueNearWhite(rgba, start)) continue
    seen[start] = 1
    let top = 0
    let size = 0
    stack[top++] = start
    const members: number[] = []
    while (top > 0) {
      const p = stack[--top]
      members.push(p)
      size++
      const x = p % width
      const y = (p - x) / width
      if (x > 0 && !seen[p - 1] && isOpaqueNearWhite(rgba, p - 1)) { seen[p - 1] = 1; stack[top++] = p - 1 }
      if (x < width - 1 && !seen[p + 1] && isOpaqueNearWhite(rgba, p + 1)) { seen[p + 1] = 1; stack[top++] = p + 1 }
      if (y > 0 && !seen[p - width] && isOpaqueNearWhite(rgba, p - width)) { seen[p - width] = 1; stack[top++] = p - width }
      if (y < height - 1 && !seen[p + width] && isOpaqueNearWhite(rgba, p + width)) { seen[p + width] = 1; stack[top++] = p + width }
    }
    if (size >= MIN_REGION_PX) regions.push({ pixels: Int32Array.from(members) })
  }
  return regions
}

export function clearRegionsOutsideGuide(
  rgba: Buffer,
  regions: EnclosedWhiteRegion[],
  guide: Uint8Array,
): number {
  let cleared = 0
  for (const { pixels } of regions) {
    let sum = 0
    for (let k = 0; k < pixels.length; k++) sum += guide[pixels[k]]
    if (sum / pixels.length >= GUIDE_BACKGROUND_MAX) continue
    for (let k = 0; k < pixels.length; k++) rgba[pixels[k] * 4 + 3] = 0
    cleared += pixels.length
  }
  return cleared
}
