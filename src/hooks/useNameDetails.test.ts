import { mockFunction, renderHook } from '@app/test-utils'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useDnsOwner } from './ensjs/dns/useDnsOwner'
import { useBasicName } from './useBasicName'
import { useNameDetails } from './useNameDetails'
import { useProfile } from './useProfile'

vi.mock('./useBasicName')
vi.mock('./useProfile')
vi.mock('./ensjs/dns/useDnsOwner')

const mockUseBasicName = mockFunction(useBasicName)
const mockUseProfile = mockFunction(useProfile)
const mockUseDnsOwner = mockFunction(useDnsOwner)

describe('useNameDetails', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUseProfile.mockReturnValue({
      data: undefined,
      isLoading: false,
    })
    mockUseDnsOwner.mockReturnValue({
      data: undefined,
      isLoading: false,
    })
  })
  it('should return an error message for an invalid name', () => {
    mockUseBasicName.mockReturnValue({
      isValid: false,
      name: 'invalid',
    })

    const { result } = renderHook(() => useNameDetails({ name: 'invalid' }))
    expect(result.current.error).toEqual(expect.objectContaining({ content: 'errors.invalidName' }))
  })
  it('should not enable useProfile when normalisedName is [root]', () => {
    mockUseBasicName.mockReturnValue({
      isValid: true,
      name: '[root]',
      normalisedName: '[root]',
    })
    renderHook(() => useNameDetails({ name: '[root]' }))
    expect(mockUseProfile).toHaveBeenCalledWith(expect.objectContaining({ enabled: false }))
  })

  describe('records', () => {
    const records = {
      texts: [{ key: 'simplex.contact', value: 'https://smp4.simplex.im/a#link' }],
      coins: [{ id: 60, name: 'eth', value: '0x1' }],
      contentHash: { protocolType: 'ipfs', decoded: 'hash' },
      abi: { contentType: 1, decoded: true, abi: {} },
      address: '0x1',
      resolverAddress: '0x2',
    }
    const recordsOf = (basicName: object) => {
      mockUseBasicName.mockReturnValue({ isValid: true, ...basicName })
      mockUseProfile.mockReturnValue({ data: records, isLoading: false })
      return renderHook(() => useNameDetails({ name: 'shop.alice.testing' })).result.current.profile
    }

    it('should return no records of a subname that is not owned', () => {
      expect(recordsOf({ registrationStatus: 'notOwned', isETH: true, is2LD: false })).toEqual({
        texts: [],
        coins: [],
        contentHash: null,
        abi: null,
        address: undefined,
        resolverAddress: '0x2',
      })
    })

    it('should return the records of other names', () => {
      expect(recordsOf({ registrationStatus: 'owned', isETH: true, is2LD: false })).toBe(records)
      expect(recordsOf({ registrationStatus: 'notOwned', isETH: true, is2LD: true })).toBe(records)
      expect(recordsOf({ registrationStatus: 'notOwned', isETH: false, is2LD: false })).toBe(
        records,
      )
    })
  })
})
