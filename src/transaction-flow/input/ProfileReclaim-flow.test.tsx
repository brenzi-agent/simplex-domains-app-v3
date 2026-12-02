import { fireEvent, mockFunction, render, screen } from '@app/test-utils'

import { describe, expect, it, vi } from 'vitest'

import { useContractAddress } from '@app/hooks/chain/useContractAddress'
import { useProfile } from '@app/hooks/useProfile'

import ProfileReclaim from './ProfileReclaim-flow'

vi.mock('@app/hooks/chain/useContractAddress')
vi.mock('@app/hooks/useProfile')

const key = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQ'
const contact = `https://smp16.simplex.im/a#${key}`
const group = `https://smp16.simplex.im/g#${key}`
const channelError = 'steps.profile.options.groups.simplex.errors.simplex.channel'

mockFunction(useContractAddress).mockReturnValue('0x123' as any)
mockFunction(useProfile).mockReturnValue({
  data: { texts: [{ key: 'simplex.channel', value: group }], coins: [], contentHash: null },
  isLoading: false,
})

window.IntersectionObserver = vi.fn().mockReturnValue({
  observe: () => null,
  unobserve: () => null,
  disconnect: () => null,
})

const renderReclaim = () =>
  render(
    <ProfileReclaim
      data={{ name: 'mobile.test.simplex', label: 'mobile', parent: 'test.simplex' }}
      dispatch={vi.fn()}
      onDismiss={() => {}}
    />,
  )

describe('ProfileReclaim', () => {
  it('should accept the link of another type the name holds while it is unchanged', () => {
    renderReclaim()
    expect(screen.getByTestId('multi-url-field-simplex.channel-input-0')).toHaveValue(group)
    expect(screen.queryByText(channelError)).toBeNull()
    expect(screen.getByTestId('reclaim-profile-next')).toBeEnabled()
  })

  it('should refuse the link once it is changed to another link of another type', async () => {
    renderReclaim()
    fireEvent.change(screen.getByTestId('multi-url-field-simplex.channel-input-0'), {
      target: { value: contact },
    })
    expect(await screen.findByText(channelError)).toBeVisible()
    expect(screen.getByTestId('reclaim-profile-next')).toBeDisabled()
  })
})
