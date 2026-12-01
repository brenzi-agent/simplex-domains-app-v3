import { act, renderHook, waitFor } from '@app/test-utils'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { getAddressRecord } from '@ensdomains/ensjs/public'

import { getOwnerQueryFn } from '@app/hooks/ensjs/public/useOwner'

import { useSimpleSearch } from './useSimpleSearch'

vi.mock('@ensdomains/ensjs/public')
vi.mock('@app/hooks/ensjs/public/useOwner')
vi.mock('@app/hooks/useDebouncedCallback', () => ({ default: (callback: unknown) => callback }))

const ADDRESS = '0x2222222222222222222222222222222222222222'
const NAME = 'shop.alice.testing'
const FOUND = [{ name: NAME, address: ADDRESS }]

const mockGetAddressRecord = vi.mocked(getAddressRecord)
const readOwner = vi.fn()

const search = () => {
  const { result } = renderHook(() => useSimpleSearch())
  return async (query: string) => {
    await act(async () => result.current.mutate(query))
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    return result.current.data
  }
}

describe('useSimpleSearch', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(getOwnerQueryFn).mockReturnValue(readOwner)
    mockGetAddressRecord.mockResolvedValue({ id: 60, name: 'eth', value: ADDRESS })
  })

  it('finds the address of a subname that is held', async () => {
    readOwner.mockResolvedValue({ owner: ADDRESS, ownershipLevel: 'registry' })
    expect(await search()(NAME)).toEqual(FOUND)
  })

  it('finds no address of a subname that is not held', async () => {
    readOwner.mockResolvedValue(null)
    expect(await search()(NAME)).toEqual([])
  })

  it('finds no address of a subname whose owner could not be read', async () => {
    readOwner.mockRejectedValue(new Error('rpc'))
    expect(await search()(NAME)).toEqual([])
  })

  it('reads the owner of a subname again when it is searched again', async () => {
    const resultsOf = search()
    readOwner.mockResolvedValue({ owner: ADDRESS, ownershipLevel: 'registry' })
    expect(await resultsOf(NAME)).toEqual(FOUND)
    readOwner.mockResolvedValue(null)
    await waitFor(async () => expect(await resultsOf(NAME)).toEqual([]))
  })

  it('finds the address of other names without reading their owner', async () => {
    expect(await search()('alice.testing')).toEqual([{ name: 'alice.testing', address: ADDRESS }])
    expect(readOwner).not.toHaveBeenCalled()
  })
})
