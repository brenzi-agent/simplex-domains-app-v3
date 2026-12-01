import { act, renderHook, waitFor } from '@app/test-utils'

import { onlineManager } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { isNameUnavailable, useNameCheck } from './useNameCheck'

const SERVICE = 'https://service.test'
const FIVE_MINUTES = 5 * 60_000

const mockFetch = vi.fn()
const answer = (body: unknown, status = 200) =>
  mockFetch.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }))

let nameCount = 0
const newName = () => {
  nameCount += 1
  return `name${nameCount}.simplex`
}

beforeEach(() => {
  mockFetch.mockReset()
  vi.stubGlobal('fetch', mockFetch)
  vi.stubEnv('NEXT_PUBLIC_NAMES_SERVICE_URL', SERVICE)
})

afterEach(() => {
  onlineManager.setOnline(true)
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('isNameUnavailable', () => {
  it('should ask the service for the label of the name, in a request without a preflight', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout')
    answer({ unavailable: true })
    expect(await isNameUnavailable('alicebakery.simplex')).toBe(true)
    expect(mockFetch).toHaveBeenCalledOnce()
    const [url, request] = mockFetch.mock.calls[0]
    expect(url).toBe(`${SERVICE}/api/name/check`)
    expect(request).toMatchObject({
      method: 'POST',
      body: '{"label":"alicebakery"}',
      redirect: 'error',
    })
    expect(request.headers).toBeUndefined()
    expect(timeout).toHaveBeenCalledExactlyOnceWith(10_000)
    expect(request.signal).toBe(timeout.mock.results[0].value)
    timeout.mockRestore()
  })

  it('should keep an answer for 5 minutes', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    const name = newName()
    answer({ unavailable: false })
    expect(await isNameUnavailable(name)).toBe(false)
    vi.setSystemTime(Date.now() + FIVE_MINUTES - 1)
    expect(await isNameUnavailable(name)).toBe(false)
    expect(mockFetch).toHaveBeenCalledOnce()
    vi.setSystemTime(Date.now() + 1)
    answer({ unavailable: true })
    expect(await isNameUnavailable(name)).toBe(true)
    expect(mockFetch).toHaveBeenCalledTimes(2)
  })

  it.each([
    ['a status other than 200', () => answer({ unavailable: false }, 429)],
    ['an answer without a Boolean', () => answer({ unavailable: 'no' })],
    ['an answer that is not an object', () => answer(null)],
    [
      'an answer that is not JSON',
      () => mockFetch.mockResolvedValueOnce(new Response('<html></html>')),
    ],
    ['a failed request', () => mockFetch.mockRejectedValueOnce(new TypeError('Failed to fetch'))],
  ])('should have no answer from %s, and ask again', async (_, setAnswer) => {
    const name = newName()
    setAnswer()
    await expect(isNameUnavailable(name)).rejects.toThrow()
    answer({ unavailable: false })
    expect(await isNameUnavailable(name)).toBe(false)
  })

  it('should make no request in a build without the service', async () => {
    vi.stubEnv('NEXT_PUBLIC_NAMES_SERVICE_URL', '')
    expect(await isNameUnavailable(newName())).toBe(false)
    expect(mockFetch).not.toHaveBeenCalled()
  })
})

describe('useNameCheck', () => {
  it.each([
    [true, 'unavailable'],
    [false, 'available'],
  ] as const)('should wait for the answer %s, then say %s', async (unavailable, status) => {
    answer({ unavailable })
    const name = newName()
    const { result } = renderHook(() => useNameCheck({ name, enabled: true }))
    expect(result.current.status).toBe('loading')
    await waitFor(() => expect(result.current.status).toBe(status))
  })

  it('should ask once without an answer, and again on retry', async () => {
    mockFetch.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    const name = newName()
    const { result } = renderHook(() => useNameCheck({ name, enabled: true }))
    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(mockFetch).toHaveBeenCalledOnce()
    answer({ unavailable: false })
    act(() => result.current.retry())
    await waitFor(() => expect(result.current.status).toBe('available'))
  })

  it('should make no request until it is enabled', async () => {
    const name = newName()
    const { result, rerender } = renderHook(({ enabled }) => useNameCheck({ name, enabled }), {
      initialProps: { enabled: false },
    })
    expect(mockFetch).not.toHaveBeenCalled()
    expect(result.current.status).toBe('unasked')
    answer({ unavailable: false })
    rerender({ enabled: true })
    await waitFor(() => expect(result.current.status).toBe('available'))
    expect(mockFetch).toHaveBeenCalledOnce()
  })

  it('should wait without an answer while the browser is offline', () => {
    onlineManager.setOnline(false)
    const { result } = renderHook(() => useNameCheck({ name: newName(), enabled: true }))
    expect(result.current.status).toBe('loading')
  })
})
