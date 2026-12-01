import { beforeEach, describe, expect, it, vi } from 'vitest'

import { getAddressRecord } from '@ensdomains/ensjs/public'

import { ConfigWithEns } from '@app/types'

import { getAddressRecordQueryFn } from './useAddressRecord'
import { getOwnerQueryFn } from './useOwner'

vi.mock('@ensdomains/ensjs/public')
vi.mock('./useOwner')

const ADDRESS = '0x2222222222222222222222222222222222222222'
const RECORD = { id: 60, name: 'eth', value: ADDRESS }

const mockGetAddressRecord = vi.mocked(getAddressRecord)
const readOwner = vi.fn()
const config = { getClient: () => ({}) } as unknown as ConfigWithEns

const recordOf = (name: string) =>
  getAddressRecordQueryFn(config)({
    queryKey: [{ name }, 1337, undefined, undefined, 'getAddressRecord'],
  } as never)

describe('getAddressRecordQueryFn', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(getOwnerQueryFn).mockReturnValue(readOwner)
    mockGetAddressRecord.mockResolvedValue(RECORD)
  })

  it('returns the address record of a subname that is held', async () => {
    readOwner.mockResolvedValue({ owner: ADDRESS, ownershipLevel: 'registry' })
    expect(await recordOf('shop.alice.testing')).toEqual(RECORD)
    expect(readOwner).toHaveBeenCalledWith(
      expect.objectContaining({
        queryKey: [{ name: 'shop.alice.testing' }, 1337, undefined, undefined, 'getOwner'],
      }),
    )
  })

  it('returns no address record of a subname that is not held', async () => {
    readOwner.mockResolvedValue(null)
    expect(await recordOf('shop.alice.testing')).toBeNull()
    expect(mockGetAddressRecord).not.toHaveBeenCalled()
  })

  it('rethrows a failed read of the owner', async () => {
    readOwner.mockRejectedValue(new Error('rpc'))
    await expect(recordOf('shop.alice.testing')).rejects.toThrow('rpc')
  })

  it.each(['alice.testing', 'shop.alice.eth'])(
    'returns the address record of %s without reading its owner',
    async (name) => {
      expect(await recordOf(name)).toEqual(RECORD)
      expect(readOwner).not.toHaveBeenCalled()
    },
  )
})
