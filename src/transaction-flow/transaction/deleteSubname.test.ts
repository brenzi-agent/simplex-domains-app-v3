import { decodeFunctionData, labelhash, namehash, parseAbi } from 'viem'
import { describe, expect, it, vi } from 'vitest'

import { ClientWithEns, ConnectorClientWithEns } from '@app/types'

import deleteSubname from './deleteSubname'

vi.mock('@app/constants/chains', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getSnrcAddresses: () => ({ SubnameRegistrar: SUBNAME_REGISTRAR }),
}))

const SUBNAME_REGISTRAR = '0x1111111111111111111111111111111111111111'

const abi = parseAbi([
  'function deleteSubname(bytes32 parentNode, string label)',
  'function purge(bytes32 parentNode, bytes32[] labelhashes)',
])

const callOf = async (method?: 'setRecord' | 'purge') => {
  const { to, data } = await deleteSubname.transaction({
    client: { chain: { id: 1 } } as unknown as ClientWithEns,
    connectorClient: {} as ConnectorClientWithEns,
    data: { name: 'shop.alice.simplex', contract: 'registry', method },
  })
  return { to, ...decodeFunctionData({ abi, data }) }
}

describe('deleteSubname', () => {
  it('purges a subname, which the contract skips while it is held', async () => {
    expect(await callOf('purge')).toEqual({
      to: SUBNAME_REGISTRAR,
      functionName: 'purge',
      args: [namehash('alice.simplex'), [labelhash('shop')]],
    })
  })

  it.each([undefined, 'setRecord' as const])('deletes a subname with %s', async (method) => {
    expect(await callOf(method)).toEqual({
      to: SUBNAME_REGISTRAR,
      functionName: 'deleteSubname',
      args: [namehash('alice.simplex'), 'shop'],
    })
  })
})
