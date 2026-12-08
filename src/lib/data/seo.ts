import "server-only"

import { cache } from "react"
import { sdk } from "@lib/config"

export type SeoReference = "product" | "product_category"
export type SeoFields = { meta_title: string | null; meta_description: string | null }

const EMPTY: SeoFields = { meta_title: null, meta_description: null }

/**
 * The page's meta title and description in `locale` from the backend SEO
 * module (imported from hecten.com, editable in the admin). Null fields - or a
 * failed request - mean "generate it" on the storefront.
 */
export const getSeoFields = cache(
  async (reference: SeoReference, referenceId: string, locale: string): Promise<SeoFields> => {
    try {
      const { seo } = await sdk.client.fetch<{ seo: SeoFields }>(`/store/seo`, {
        query: { reference, reference_id: referenceId, locale_code: locale },
        next: { revalidate: 3600, tags: [`seo-${referenceId}`] },
      })
      return seo ?? EMPTY
    } catch {
      return EMPTY
    }
  }
)
