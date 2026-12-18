import { ReactNode } from "react"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

/**
 * Dark Hecten-style button linking to all products filtered by the "Sexe"
 * filter (Products → Filters in the admin). `query` is already in the shop's
 * language: ?sexe=fille (fr), ?gender=girls (en).
 */
export default function ShopButton({
  query,
  children,
}: {
  query: Record<string, string>
  children: ReactNode
}) {
  return (
    <LocalizedClientLink
      href={{ pathname: "/products", query }}
      className="inline-flex items-center justify-center min-h-[36px] px-[10px] py-[5px] bg-[#32373c] border border-[#333] font-[system-ui] text-[16px] leading-[24px] font-semibold text-white hover:bg-black duration-300"
    >
      {children}
    </LocalizedClientLink>
  )
}
