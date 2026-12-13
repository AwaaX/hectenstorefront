import { ReactNode } from "react"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

/**
 * Dark Hecten-style button linking to all products filtered by the "Sexe"
 * filter (Products → Filters in the admin), e.g. /fr-fr/produits?sexe=homme,unisexe.
 * `choices` are the filter's choice handles: femme, homme, unisexe, enfant,
 * garcon, fille.
 */
export default function ShopButton({
  choices,
  children,
}: {
  choices: string[]
  children: ReactNode
}) {
  return (
    <LocalizedClientLink
      href={{ pathname: "/products", query: { sexe: choices.join(",") } }}
      className="inline-flex items-center justify-center min-h-[36px] px-[10px] py-[5px] bg-[#32373c] border border-[#333] font-[system-ui] text-[16px] leading-[24px] font-semibold text-white hover:bg-black duration-300"
    >
      {children}
    </LocalizedClientLink>
  )
}
