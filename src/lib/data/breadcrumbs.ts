import type { HttpTypes } from "@medusajs/types"
import { getCachedCategoryTranslations } from "@lib/data/category-page"
import { getLocaleVariations, normalizeLocaleToStorefront } from "@lib/util/locale"
import { resolveLocalizedHandle } from "@lib/util/localized-handle"
import { getBreadcrumbCategories } from "@lib/util/product"

type TranslationEntry = { handle?: string; translations?: { name?: string } }

/**
 * The product page's category trail (visible breadcrumb and JSON-LD) in the
 * page's language. The backend translates a product's own categories but not
 * their `parent_category`, which came out in French on every locale
 * (`/en-us/trousse-toilette` › "Trousses de toilette"). The parent's
 * translations are looked up (one cached request) and applied here.
 */
export async function getLocalizedBreadcrumbCategories(
  categories: HttpTypes.StoreProductCategory[],
  locale: string
) {
  const crumbs = getBreadcrumbCategories(categories)
  if (crumbs.length < 2) return crumbs

  const [parent, child] = crumbs
  const parentHandle = parent.handle.replace(/^\//, "")
  const translations = await getCachedCategoryTranslations(parentHandle).catch(
    () => null
  )
  if (!translations) return crumbs

  const localizedHandle =
    resolveLocalizedHandle({
      handle: translations.handle,
      customTranslation: translations.custom_translation,
      locale,
    }) ?? parentHandle

  const entries = (translations.custom_translation ?? {}) as Record<
    string,
    TranslationEntry | undefined
  >
  const localizedName =
    getLocaleVariations(normalizeLocaleToStorefront(locale))
      .map((variation) => entries[variation]?.translations?.name)
      .find(Boolean) ?? parent.name

  const childHandle = child.handle.split("/").pop()
  return [
    { name: localizedName, handle: `/${localizedHandle}` },
    { name: child.name, handle: `/${localizedHandle}/${childHandle}` },
  ]
}
