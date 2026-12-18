"use server"

import { SEARCH_INDEX_NAME, searchClient } from "@lib/config"
import { searchAttributesFor } from "@lib/util/locale"



interface Hits {
  readonly objectID?: string
  id?: string
  [x: string | number | symbol]: unknown
}

/**
 * Uses MeiliSearch or Algolia to search for a query
 * @param {string} query - search query
 * @param {string} locale - storefront locale; only its fields are matched
 */
export async function search(query: string, locale: string) {
  // MeiliSearch
  const queries = [
    {
      params: {
        query,
        restrictSearchableAttributes: searchAttributesFor(locale),
      },
      indexName: SEARCH_INDEX_NAME,
    },
  ]
  const { results } = (await searchClient.search(queries as any)) as Record<
    string,
    any
  >
  const { hits } = results[0] as { hits: Hits[] }

  // In case you want to use Algolia instead of MeiliSearch, uncomment the following lines and delete the above lines.

  // const index = searchClient.initIndex(SEARCH_INDEX_NAME)
  // const { hits } = (await index.search(query)) as { hits: Hits[] }

  return hits
}
