/** GET /store/swatches (backend swatch module). */
export type StoreSwatchVisual = {
  type: "color" | "multi_color" | "gradient" | "image" | "label"
  /** CSS background (colour, gradient or url(...)); null for labels. */
  css: string | null
  /** Small square image, for image swatches. */
  image_url?: string | null
  label?: string | null
}

export type StoreSwatchValue = {
  value_id: string
  /** The option value, untranslated: variants are matched on it. */
  value: string
  /** What to show, in the request's locale. */
  title: string
  /** The swatch's short label ("6-9M"), translated; null when none. */
  label: string | null
  swatch: StoreSwatchVisual | null
  source: "product" | "variant" | "value" | "label"
  variant_ids: string[]
  /** A large photo of the first variant with the value. */
  preview_image: string | null
}

export type StoreSwatchDisplay = {
  configured_mode: string
  mode: "swatch" | "button" | "dropdown"
  shape: "circle" | "square"
  use_variant_images: boolean
  show_on_card: boolean
  max_on_card: number
  max_on_page: number
  dropdown_above: number
}

export type StoreSwatchOption = {
  option_id: string
  title: string
  display: StoreSwatchDisplay
  values: StoreSwatchValue[]
  /** Values left out by the card limit. */
  more: number
}

export type StoreSwatchProduct = {
  product_id: string
  options: StoreSwatchOption[]
}
