import { SupportedSimplexRecordKey } from '@app/constants/supportedSimplexRecordKeys'

export type SimplexLinkType = 'contact' | 'channel' | 'group' | 'relay'

export const simplexLinkType = (link: string): SimplexLinkType | undefined => undefined

export const holdsLinksOfItsType = (
  key: SupportedSimplexRecordKey,
  value: string | undefined,
): boolean => true
