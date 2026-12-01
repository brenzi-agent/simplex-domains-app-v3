import { getFeeHistory } from '@wagmi/core'
import { HttpRequestError } from 'viem'
import { estimateGas, prepareTransactionRequest } from 'viem/actions'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { isNameUnavailable } from '@app/hooks/useNameCheck'
import { createTransactionRequest, TransactionName } from '@app/transaction-flow/transaction'
import { ConfigWithEns, ConnectorClientWithEns } from '@app/types'
import { createAccessList } from '@app/utils/query/createAccessList'

import { createTransactionRequestQueryFn, getLargestMedianGasFee } from './query'

vi.mock('@getpara/rainbowkit', () => ({
  useConnectModal: () => ({
    openConnectModal: vi.fn(),
  }),
  connectorsForWallets: () => [() => {}],
}))

vi.mock('@wagmi/core', async () => {
  const originalModule = await vi.importActual('@wagmi/core')
  return {
    ...originalModule,
    getFeeHistory: vi.fn(),
  }
})
vi.mock('viem/actions', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  estimateGas: vi.fn(),
  prepareTransactionRequest: vi.fn(),
}))
vi.mock('@app/hooks/useNameCheck')
vi.mock('@app/transaction-flow/transaction')
vi.mock('@app/utils/query/createAccessList')

const ACCOUNT = '0x1111111111111111111111111111111111111111'
const CONTROLLER = '0x6666666666666666666666666666666666666666'

describe('createTransactionRequestQueryFn', () => {
  const mockIsNameUnavailable = vi.mocked(isNameUnavailable)
  const mockCreateTransactionRequest = vi.mocked(createTransactionRequest)

  const createRequest = (name: TransactionName, client = {}) =>
    createTransactionRequestQueryFn({ getClient: () => client } as unknown as ConfigWithEns)({
      connectorClient: { account: { address: ACCOUNT } } as unknown as ConnectorClientWithEns,
      connections: [] as never,
    })({
      queryKey: [
        { key: 'commit', step: 0, name, data: { name: 'alicebakery.simplex' } as never },
        1,
        ACCOUNT,
        undefined,
        'createTransactionRequest',
      ],
    } as never)

  beforeEach(() => {
    vi.clearAllMocks()
    mockCreateTransactionRequest.mockResolvedValue({ to: CONTROLLER, data: '0x' } as never)
    vi.mocked(createAccessList).mockResolvedValue({ accessList: [], gasUsed: '0x64' } as never)
    vi.mocked(estimateGas).mockResolvedValue(1n)
    vi.mocked(prepareTransactionRequest).mockResolvedValue({ to: CONTROLLER, gas: 1n } as never)
  })

  it('should create the commit of a name that is available', async () => {
    mockIsNameUnavailable.mockResolvedValue(false)
    expect(await createRequest('commitName')).toMatchObject({
      data: { to: CONTROLLER, gas: 1n },
      error: null,
    })
    expect(mockIsNameUnavailable).toHaveBeenCalledWith('alicebakery.simplex')
  })

  it.each([
    ['of an unavailable name', () => mockIsNameUnavailable.mockResolvedValue(true)],
    [
      'of a name that could not be checked',
      () => mockIsNameUnavailable.mockRejectedValue(new TypeError('Failed to fetch')),
    ],
    [
      'of a name whose check failed as a request to the node would',
      () => mockIsNameUnavailable.mockRejectedValue(new HttpRequestError({ url: '' })),
    ],
  ])('should create no commit %s, and make no request to the node', async (_, setAnswer) => {
    setAnswer()
    const { data, error } = await createRequest('commitName')
    expect(data).toBeNull()
    expect(error).toBeInstanceOf(Error)
    expect(error?.message).not.toBe('')
    expect(mockCreateTransactionRequest).not.toHaveBeenCalled()
    expect(estimateGas).not.toHaveBeenCalled()
  })

  it('should name the unavailable name', async () => {
    mockIsNameUnavailable.mockResolvedValue(true)
    expect((await createRequest('commitName')).error?.message).toBe(
      'alicebakery.simplex is not available.',
    )
  })

  it.each(['registerName', 'extendNames', 'updateProfileRecords'] as const)(
    'should create %s without a check',
    async (name) => {
      expect((await createRequest(name)).data).not.toBeNull()
      expect(mockIsNameUnavailable).not.toHaveBeenCalled()
    },
  )
})

describe('getLargestMedianGasFee', () => {
  it('should return the largest median gas fee from the reward array', async () => {
    getFeeHistory.mockReturnValue({
      baseFeePerGas: [],
      gasUsedRatio: [],
      oldestBlock: 0n,
      reward: [
        [1000n], // Block 1 median fee
        [2000n], // Block 2 median fee
        [1500n], // Block 3 median fee
        [3000n], // Block 4 median fee
        [2500n], // Block 5 median fee
      ],
    })

    const result = await getLargestMedianGasFee()
    expect(result).toBe(3000n)
    expect(getFeeHistory).toHaveBeenCalledWith(expect.anything(), {
      blockCount: 5,
      rewardPercentiles: [50],
    })
  })

  it('should return the default max priority fee per gas if getFeeHistory fails', async () => {
    getFeeHistory.mockRejectedValue(new Error('Failed to get fee history'))
    const result = await getLargestMedianGasFee()
    expect(result).toBe(5000000000n)
  })

  it('should return the default max priority fee per gas if getFeeHistory returns an empty reward array', async () => {
    getFeeHistory.mockResolvedValue({
      baseFeePerGas: [],
      gasUsedRatio: [],
      oldestBlock: 0n,
      reward: [],
    })
    const result = await getLargestMedianGasFee()
    expect(result).toBe(5000000000n)
  })
})
