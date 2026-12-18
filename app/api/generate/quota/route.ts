import { readGenerationQuota } from '@/lib/generation/quota'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  const quota = await readGenerationQuota()
  return Response.json(quota, { headers: { 'Cache-Control': 'no-store' } })
}
