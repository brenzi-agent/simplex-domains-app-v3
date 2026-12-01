import { mockFunction, render, screen, userEvent } from '@app/test-utils'

import { useForm } from 'react-hook-form'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useAddressRecord } from '@app/hooks/ensjs/public/useAddressRecord'

import { DogFood } from './DogFood'

vi.mock('@app/hooks/ensjs/public/useAddressRecord')
vi.mock('@app/hooks/useDebouncedCallback', () => ({ default: (callback: unknown) => callback }))
vi.mock('./TransactionDialogManager/DisplayItems', () => ({ DisplayItems: () => null }))

const ADDRESS = '0x2222222222222222222222222222222222222222'

const mockUseAddressRecord = mockFunction(useAddressRecord)

const Form = () => {
  const form = useForm({ mode: 'onChange', defaultValues: { dogfoodRaw: '', address: '' } })
  return (
    <>
      <DogFood {...(form as object as Parameters<typeof DogFood>[0])} />
      <span data-testid="address">{form.watch('address')}</span>
    </>
  )
}

const addressOf = async (name: string, state: object) => {
  mockUseAddressRecord.mockReturnValue({
    data: { id: 60, name: 'eth', value: ADDRESS },
    isCachedData: false,
    isError: false,
    ...state,
  } as never)
  render(<Form />)
  await userEvent.type(screen.getByTestId('dogfood'), name)
  return screen.getByTestId('address').textContent
}

describe('DogFood', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('takes the address of a name', async () => {
    expect(await addressOf('resolver.alice.testing', {})).toBe(ADDRESS)
  })

  it.each([{ data: null }, { isCachedData: true }, { isError: true }])(
    'takes no address with %o',
    async (state) => {
      expect(await addressOf('resolver.alice.testing', state)).toBe('')
    },
  )

  it.each([
    { input: 'Shop.Alice.testing', name: 'shop.alice.testing', enabled: true },
    { input: 'sho­p.alice.testing', name: 'shop.alice.testing', enabled: true },
    { input: 'shop.alice.testing.', name: '', enabled: false },
  ])('asks for the address of the normalised name of $input', async ({ input, ...params }) => {
    await addressOf(input, {})
    expect(mockUseAddressRecord).toHaveBeenLastCalledWith(params)
  })
})
