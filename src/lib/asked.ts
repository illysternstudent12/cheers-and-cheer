import { isPartner } from '../state/live'
import type { Venue } from '../types'
import { t } from './i18n'

/** Where a request really went: a partner bar sees it, any other bar doesn't get it until it joins. */
export const askedNote = (v: Venue) => (isPartner(v.id) ? t`${v.name} can see your request now.` : t`Saved, but ${v.name} hasn’t joined us, so they haven’t got it.`)
