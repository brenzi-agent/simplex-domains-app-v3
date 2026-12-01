export type NameCheckStatus = 'loading' | 'error' | 'unavailable' | 'available'

export const isNameUnavailable = async (name: string) => name === undefined

export const useNameCheck = ({ name }: { name: string; enabled: boolean }) => ({
  status: (name ? 'available' : 'loading') as NameCheckStatus,
  retry: () => {},
})
