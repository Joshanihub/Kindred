import { getTranslations } from 'next-intl/server'
import { FamilySafetyClient } from '@/components/family-safety-client'
import { getCurrentApplicationUser } from '@/lib/auth/application-user'
import {
  listFamilyData,
  listMissingPersons,
  type FamilySafetyData,
  type MissingPerson,
} from '@/lib/db/family-safety'
import { errorLogger } from '@/lib/error-logger'

export const dynamic = 'force-dynamic'

export default async function FamilySafetyPage() {
  const common = await getTranslations('common')
  let initialMissingPeople: MissingPerson[] = []
  let initialFamilyData: FamilySafetyData | null = null
  let initialLoadError: string | null = null

  try {
    const [missingPeople, user] = await Promise.all([
      listMissingPersons(),
      getCurrentApplicationUser(),
    ])
    initialMissingPeople = missingPeople
    initialFamilyData = user ? await listFamilyData(user.id) : null
  } catch (error) {
    errorLogger.logServerError(error, {
      endpoint: 'family-safety-page',
      context: 'Unable to load initial family safety data',
    })
    initialLoadError = common('error_loading_data')
  }

  return (
    <FamilySafetyClient
      initialMissingPeople={initialMissingPeople}
      initialFamilyData={initialFamilyData}
      initialLoadError={initialLoadError}
    />
  )
}
