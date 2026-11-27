"use client"

import { ReactNode, createContext, useContext, useState } from "react"

type SelectedOptions = Record<string, string | undefined>

const SelectedOptionsContext = createContext<{
  options: SelectedOptions
  setOptions: (options: SelectedOptions) => void
} | null>(null)

/**
 * Shares the option values picked in ProductActions (option id → value) with
 * the rest of the product page, so the gallery can show that variant's images.
 */
export function SelectedOptionsProvider({ children }: { children: ReactNode }) {
  const [options, setOptions] = useState<SelectedOptions>({})
  return (
    <SelectedOptionsContext.Provider value={{ options, setOptions }}>
      {children}
    </SelectedOptionsContext.Provider>
  )
}

/** Null outside a SelectedOptionsProvider */
export const useSelectedOptions = () => useContext(SelectedOptionsContext)
