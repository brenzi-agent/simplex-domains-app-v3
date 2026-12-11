import { useSearchParams } from 'next/navigation'
import { Address, isAddress } from 'viem'

export type TestParameters = { salesOpen: boolean; owner?: Address }

export const useTestParameters = (): TestParameters => {
  const searchParams = useSearchParams()
  if (process.env.NEXT_PUBLIC_TEST_PARAMETERS !== '1') return { salesOpen: false }
  const owner = searchParams?.get('owner')
  return {
    salesOpen: searchParams?.get('salesOpen') === '1',
    owner: owner && isAddress(owner) ? owner : undefined,
  }
}
