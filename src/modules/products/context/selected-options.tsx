"use client"

import { ReactNode, createContext, useContext, useState } from "react"

type SelectedOptions = Record<string, string | undefined>

const SelectedOptionsContext = createContext<{
  options: SelectedOptions
  setOptions: (options: SelectedOptions) => void
  /** Quantity chosen in ProductActions (used by the sticky tabs' button). */
  quantity: number
  setQuantity: (quantity: number) => void
} | null>(null)

/**
 * Shares the option values picked in ProductActions (option id → value) and
 * the chosen quantity with the rest of the product page: the gallery shows
 * that variant's images, and the sticky tabs' "Add to cart" adds it.
 */
export function SelectedOptionsProvider({ children }: { children: ReactNode }) {
  const [options, setOptions] = useState<SelectedOptions>({})
  const [quantity, setQuantity] = useState(1)
  return (
    <SelectedOptionsContext.Provider
      value={{ options, setOptions, quantity, setQuantity }}
    >
      {children}
    </SelectedOptionsContext.Provider>
  )
}

/** Null outside a SelectedOptionsProvider */
export const useSelectedOptions = () => useContext(SelectedOptionsContext)
