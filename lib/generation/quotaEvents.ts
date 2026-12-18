export const SIGN_IN_REQUIRED_CODE = 'GENERATION_SIGN_IN_REQUIRED'

const GATE_EVENT = 'me:generation-gate'
const USED_EVENT = 'me:generation-used'

export function reportGenerationSubmit(status: number, data: { code?: unknown } | null) {
  if (typeof window === 'undefined') return
  if (status === 429 && data?.code === SIGN_IN_REQUIRED_CODE) {
    window.dispatchEvent(new Event(GATE_EVENT))
  }
  window.dispatchEvent(new Event(USED_EVENT))
}

export function openGenerationGate() {
  window.dispatchEvent(new Event(GATE_EVENT))
}

export function onGenerationGate(listener: () => void) {
  window.addEventListener(GATE_EVENT, listener)
  return () => window.removeEventListener(GATE_EVENT, listener)
}

export function onGenerationUsed(listener: () => void) {
  window.addEventListener(USED_EVENT, listener)
  return () => window.removeEventListener(USED_EVENT, listener)
}
