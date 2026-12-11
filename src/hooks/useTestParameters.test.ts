import { mockFunction, renderHook } from '@app/test-utils'

import { useSearchParams } from 'next/navigation'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { useTestParameters } from './useTestParameters'

vi.mock('next/navigation')

const mockUseSearchParams = mockFunction(useSearchParams)

const OWNER = '0x098B716B8Aaf21512996dC57EB0615e2383E2f96'

const parametersOf = (query: string) => {
  mockUseSearchParams.mockReturnValue(new URLSearchParams(query) as never)
  return renderHook(() => useTestParameters()).result.current
}

describe('useTestParameters', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('should ignore the parameters in a build without test parameters', () => {
    expect(parametersOf(`salesOpen=1&owner=${OWNER}`)).toEqual({ salesOpen: false })
  })

  it('should read the parameters in a build with test parameters', () => {
    vi.stubEnv('NEXT_PUBLIC_TEST_PARAMETERS', '1')
    expect(parametersOf(`salesOpen=1&owner=${OWNER}`)).toEqual({ salesOpen: true, owner: OWNER })
  })

  it('should ignore an owner that is not an address', () => {
    vi.stubEnv('NEXT_PUBLIC_TEST_PARAMETERS', '1')
    expect(parametersOf('owner=0x1234')).toEqual({ salesOpen: false, owner: undefined })
  })
})
