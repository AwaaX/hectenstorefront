"use client"

import { Configure } from "react-instantsearch"
import { useLocale } from "next-intl"
import { searchAttributesFor } from "@lib/util/locale"

/**
 * Put inside an <InstantSearch>: limits matching to the current locale's
 * fields (see searchAttributesFor).
 */
export default function LocaleSearchConfig() {
  const locale = useLocale()
  return <Configure restrictSearchableAttributes={searchAttributesFor(locale)} />
}
