import { act, renderHook, waitFor } from '@app/test-utils'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { getAddressRecord } from '@ensdomains/ensjs/public'

import { getOwnerQueryFn } from '@app/hooks/ensjs/public/useOwner'

import { useSimpleSearch } from './useSimpleSearch'

vi.mock('@ensdomains/ensjs/public')
vi.mock('@app/hooks/ensjs/public/useOwner')

const ADDRESS = '0x2222222222222222222222222222222222222222'

const mockGetAddressRecord = vi.mocked(getAddressRecord)
const mockGetOwnerQueryFn = vi.mocked(getOwnerQueryFn)
const readOwner = vi.fn()

const resultsOf = async (query: string) => {
  const { result } = renderHook(() => useSimpleSearch())
  act(() => result.current.mutate(query))
  await waitFor(() => expect(result.current.isSuccess).toBe(true), { timeout: 3000 })
  return result.current.data
}

describe('useSimpleSearch', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mockGetOwnerQueryFn.mockReturnValue(readOwner)
    mockGetAddressRecord.mockResolvedValue({ id: 60, name: 'eth', value: ADDRESS })
  })

  it('finds the address of a subname that is held', async () => {
    readOwner.mockResolvedValue({ owner: ADDRESS, ownershipLevel: 'registry' })
    expect(await resultsOf('shop.alice.testing')).toEqual([
      { name: 'shop.alice.testing', address: ADDRESS },
    ])
  })

  it('finds no address of a subname that is not held', async () => {
    readOwner.mockResolvedValue(null)
    expect(await resultsOf('shop.alice.testing')).toEqual([])
  })

  it('finds no address of a subname whose owner could not be read', async () => {
    readOwner.mockRejectedValue(new Error('rpc'))
    expect(await resultsOf('shop.alice.testing')).toEqual([])
  })

  it('finds the address of other names without reading their owner', async () => {
    expect(await resultsOf('alice.testing')).toEqual([{ name: 'alice.testing', address: ADDRESS }])
    expect(readOwner).not.toHaveBeenCalled()
  })
})
