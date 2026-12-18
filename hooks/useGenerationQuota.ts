'use client'

import { useCallback, useEffect, useState } from 'react'
import { onGenerationUsed } from '@/lib/generation/quotaEvents'

type Allowance = { limit: number; remaining: number }

type GenerationQuota = {
  tier: 'anonymous' | 'signed_in' | 'admin'
  design: Allowance | null
  edit: Allowance | null
}

export function useGenerationQuota(pollMs?: number) {
  const [quota, setQuota] = useState<GenerationQuota | null>(null)

  const refresh = useCallback(async () => {
    try {
      const res = await fetch('/api/generate/quota', { cache: 'no-store' })
      if (res.ok) setQuota((await res.json()) as GenerationQuota)
    } catch {}
  }, [])

  useEffect(() => {
    refresh()
    return onGenerationUsed(refresh)
  }, [refresh])

  useEffect(() => {
    if (!pollMs) return
    const id = window.setInterval(refresh, pollMs)
    return () => window.clearInterval(id)
  }, [pollMs, refresh])

  return { quota, refresh }
}
