import { randomUUID } from 'node:crypto'
import MedicalPageClient from '@/components/medical/medical-page-client'
import { getCurrentApplicationUser } from '@/lib/auth/application-user'
import { getMedicalHistory, getMedicalRecord } from '@/lib/db/medical'
import type { MedicalHistoryEvent, MedicalRecord } from '@/lib/db/medical'
import { errorLogger } from '@/lib/error-logger'

export const dynamic = 'force-dynamic'

export default async function MedicalPage() {
  const startedAt = Date.now()
  const requestId = randomUUID()
  let userId: string | null = null
  let record: MedicalRecord | null = null
  let history: MedicalHistoryEvent[] = []
  let message: string | undefined
  let status = 200

  try {
    const user = await getCurrentApplicationUser()
    userId = user?.id ?? null
    if (user) {
      record = await getMedicalRecord(user.id)
      if (record) history = await getMedicalHistory(user.id, record.id) ?? []
    }
  } catch (error) {
    status = 503
    message = 'Medical data is temporarily unavailable.'
    errorLogger.logServerError(error, {
      endpoint: '/[locale]/medical',
      context: 'medical-page-load',
      userId: userId ?? undefined,
      requestId,
    })
  }

  console.info(JSON.stringify({
    timestamp: new Date().toISOString(),
    userId,
    endpoint: '/[locale]/medical',
    action: 'GET',
    status,
    executionTimeMs: Date.now() - startedAt,
    requestId,
  }))

  return (
    <MedicalPageClient
      initialRecord={record}
      initialHistory={history}
      initialMessage={message}
    />
  )
}
