"use client"

import { ReactNode, createContext, useContext, useState } from "react"

import type { StoreSwatchOption } from "types/swatches"

type SelectedOptions = Record<string, string | undefined>

const SelectedOptionsContext = createContext<{
  options: SelectedOptions
  setOptions: (options: SelectedOptions) => void
  /** Quantity chosen in ProductActions (used by the sticky tabs' button). */
  quantity: number
  setQuantity: (quantity: number) => void
  /** The product's resolved swatches per option (GET /store/swatches). */
  swatches: StoreSwatchOption[]
} | null>(null)

/**
 * Shares the option values picked in ProductActions (option id → value) and
 * the chosen quantity with the rest of the product page: the gallery shows
 * that variant's images, and the sticky tabs' "Add to cart" adds it. Also
 * carries the product's swatches, for the form and the sticky tabs' panel.
 */
export function SelectedOptionsProvider({
  children,
  swatches = [],
}: {
  children: ReactNode
  swatches?: StoreSwatchOption[]
}) {
  const [options, setOptions] = useState<SelectedOptions>({})
  const [quantity, setQuantity] = useState(1)
  return (
    <SelectedOptionsContext.Provider
      value={{ options, setOptions, quantity, setQuantity, swatches }}
    >
      {children}
    </SelectedOptionsContext.Provider>
  )
}

/** Null outside a SelectedOptionsProvider */
export const useSelectedOptions = () => useContext(SelectedOptionsContext)
