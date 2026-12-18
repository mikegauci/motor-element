'use client'

import { useEffect, useState } from 'react'
import { Mail, X } from 'lucide-react'
import { useGenerationQuota } from '@/hooks/useGenerationQuota'
import { onGenerationGate, openGenerationGate } from '@/lib/generation/quotaEvents'

type Status = 'idle' | 'sending' | 'sent' | 'error'

const POLL_MS = 4000

export function GenerationAllowance() {
  const { quota } = useGenerationQuota()
  if (!quota?.design || !quota.edit) return null
  const anonymous = quota.tier === 'anonymous'
  return (
    <p className="mt-3 text-xs text-muted">
      {anonymous ? 'Free today' : 'Left today'}: {quota.design.remaining} of {quota.design.limit} designs ·{' '}
      {quota.edit.remaining} of {quota.edit.limit} edits
      {anonymous && (
        <>
          {' · '}
          <button type="button" onClick={openGenerationGate} className="text-white underline underline-offset-2 hover:text-ignition">
            Sign in for more
          </button>
        </>
      )}
    </p>
  )
}

export default function GenerationGate() {
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState<Status>('idle')
  const [error, setError] = useState<string | null>(null)
  const { quota } = useGenerationQuota(open ? POLL_MS : undefined)
  const unlocked = open && quota !== null && quota.tier !== 'anonymous'

  useEffect(() => onGenerationGate(() => setOpen(true)), [])

  useEffect(() => {
    if (!open) return
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (status === 'sending') return
    setStatus('sending')
    setError(null)
    try {
      const res = await fetch('/api/auth/design-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, next: window.location.pathname }),
      })
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) throw new Error(data.error || "We couldn't send a sign-in link. Please try again.")
      setStatus('sent')
    } catch (err) {
      setError(err instanceof Error ? err.message : "We couldn't send a sign-in link. Please try again.")
      setStatus('error')
    }
  }

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-void/70 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={() => setOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="generation-gate-title"
        className="relative w-full max-w-md border border-border bg-obsidian p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Close"
          className="absolute right-3 top-3 p-1 text-muted hover:text-white"
        >
          <X size={18} />
        </button>
        <h2 id="generation-gate-title" className="flex items-center gap-2 font-sub text-xs font-bold uppercase tracking-widest text-white">
          <Mail size={14} className="text-ignition" />
          {unlocked ? "You're signed in" : 'Keep designing'}
        </h2>

        {unlocked ? (
          <>
            <p className="mt-3 text-sm text-muted">
              {quota?.design
                ? `You have ${quota.design.remaining} designs and ${quota.edit?.remaining ?? 0} edits left today. Your design is still here, so generate again when you're ready.`
                : "Your design is still here, so generate again when you're ready."}
            </p>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="mt-5 w-full bg-ignition px-5 py-3 font-sub text-xs font-bold uppercase tracking-widest text-white transition hover:bg-ignition/90"
            >
              Back to my design
            </button>
          </>
        ) : status === 'sent' ? (
          <div role="status">
            <p className="mt-3 text-sm text-muted">
              Check your inbox for a sign-in link from Motor Element. Open it, then come back to this tab. It unlocks by itself once you&apos;re signed in.
            </p>
            <p className="mt-3 text-xs text-muted">The link works once and expires in 1 hour.</p>
          </div>
        ) : (
          <form onSubmit={submit} noValidate>
            <p className="mt-3 text-sm text-muted">
              Sign in with your email to get more designs and edits each day. We&apos;ll email you a sign-in link, so there&apos;s no password.
            </p>
            <label htmlFor="generation-gate-email" className="sr-only">
              Email address
            </label>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <input
                id="generation-gate-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                aria-invalid={status === 'error' || undefined}
                aria-describedby={error ? 'generation-gate-error' : undefined}
                className="min-w-0 flex-1 border border-border bg-carbon px-4 py-3 text-base text-white placeholder:text-muted focus:border-ignition focus:outline-none"
              />
              <button
                type="submit"
                disabled={status === 'sending' || !email.trim()}
                className="bg-ignition px-5 py-3 font-sub text-xs font-bold uppercase tracking-widest text-white transition hover:bg-ignition/90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {status === 'sending' ? 'Sending…' : 'Send link'}
              </button>
            </div>
            {error && (
              <p id="generation-gate-error" role="alert" className="mt-2 text-sm text-ignition">
                {error}
              </p>
            )}
          </form>
        )}
      </div>
    </div>
  )
}
