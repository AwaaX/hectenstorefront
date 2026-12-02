/**
 * Shape of GET /store/menus/:handle (backend menu module). Labels, titles,
 * category names and every segment of `handle_path` are already localized
 * for the requested locale, with fallbacks applied server-side.
 */
export type StoreMenuCategory = {
  id: string
  name: string
  handle: string
  /** Ancestor handles root → self, e.g. ["vanity", "vanity-homme"]. */
  handle_path: string[]
}

export type StoreMenuItem = {
  id: string
  /** "category" | "heading" today; new sources may add more. */
  type: string
  label: string
  /**
   * Tooltip text, rendered as the link's HTML `title`. The merchant's title
   * when set, otherwise the category name (localized); null for headings
   * without one.
   */
  title: string | null
  css_classes: string[]
  /** Only on top-level items. */
  layout: "mega" | "dropdown" | null
  open_in_new_tab: boolean
  category: StoreMenuCategory | null
  metadata: Record<string, unknown>
  children: StoreMenuItem[]
}

export type StoreMenu = {
  id: string
  handle: string
  name: string
  location: string | null
  locale: string | null
  metadata: Record<string, unknown>
  updated_at: string
  items: StoreMenuItem[]
}
