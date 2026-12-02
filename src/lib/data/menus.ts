"use server"

import { unstable_cache } from "next/cache"
import { sdk } from "@lib/config"
import type { StoreMenu } from "types/menu"
import { getLocale } from "./locale-actions"

/**
 * One cached lookup per (handle, locale), revalidated every 60 s to match the
 * backend's Cache-Control.
 *
 * The result is cached, not the HTTP response: Next's fetch cache never stores
 * a failed response, so after a menu was deleted or deactivated (404) it would
 * keep serving the stale menu indefinitely. Caching `null` too means the header
 * falls back within a minute, and comes back within a minute once the menu
 * exists again.
 */
const fetchMenuCached = unstable_cache(
  async (handle: string, locale: string): Promise<StoreMenu | null> => {
    try {
      const { menu } = await sdk.client.fetch<{ menu: StoreMenu }>(
        `/store/menus/${encodeURIComponent(handle)}`,
        {
          query: { locale_code: locale },
          // Explicit: cookies() isn't available inside unstable_cache, so the
          // sdk wrapper can't add the locale header itself here.
          headers: { "x-medusa-locale": locale },
          cache: "no-store",
        }
      )
      return menu?.items?.length ? menu : null
    } catch {
      // Menu not created yet, backend without the menu module, network error…
      return null
    }
  },
  ["store-menu"],
  { revalidate: 60, tags: ["menus"] }
)

/**
 * Fetches a navigation menu from the backend menu module, localized for the
 * current locale. Returns null when there is no usable menu, so the header can
 * fall back to its built-in links instead of breaking the page.
 */
export async function getMenu(
  /** The header renders "main-header". */
  handle: string = "main-header"
): Promise<StoreMenu | null> {
  return fetchMenuCached(handle, await getLocale())
}
