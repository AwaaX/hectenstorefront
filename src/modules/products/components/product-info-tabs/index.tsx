"use client"

import { ReactNode, useEffect, useMemo, useRef, useState } from "react"
import { useParams } from "next/navigation"
import { useTranslations } from "next-intl"
import { HttpTypes } from "@medusajs/types"
import { clx } from "@medusajs/ui"

import { addToCart } from "@lib/data/cart"
import type { StoreProductAttribute } from "@lib/data/products"
import { extractCountryCode } from "@lib/util/locale"
import { useSelectedOptions } from "@modules/products/context/selected-options"

type Section = { id: string; label: string; badge?: number; content: ReactNode }

const BAR_HEIGHT = 51

/** Formats one attribute's values, e.g. "Gris foncé, Noir" or "27.5 cm". */
const formatValues = (a: StoreProductAttribute) =>
  a.values
    .map((v) => (a.value_type === "number" && a.unit ? `${v} ${a.unit}` : v))
    .join(", ")

/**
 * The product page's info section, as on hecten.com: a sticky tab bar
 * (Description, Additional information, Reviews + "Add to cart") above all
 * three sections stacked. Tabs scroll to their section; the tab of the section
 * in view is underlined. While the bar is stuck, the site's sticky category
 * bar slides away (see `html[data-product-tabs-stuck]` in styles.scss).
 */
export default function ProductInfoTabs({
  product,
  attributes,
  reviewCount,
  reviews,
}: {
  product: HttpTypes.StoreProduct
  attributes: StoreProductAttribute[]
  reviewCount: number
  /** The reviews block (list + form). */
  reviews: ReactNode
}) {
  const t = useTranslations("Product.Tabs")
  const ta = useTranslations("Product.Actions")
  const countryCode = extractCountryCode(useParams().locale as string)
  const selected = useSelectedOptions()
  const [active, setActive] = useState<string | null>(null)
  const [stuck, setStuck] = useState(false)
  const [isAdding, setIsAdding] = useState(false)
  const sentinelRef = useRef<HTMLDivElement>(null)

  const description = product.description?.replace(/\\n/g, "") ?? ""

  const sections: Section[] = [
    ...(description
      ? [
          {
            id: "tab-description",
            label: t("description"),
            content: (
              <div
                className="text-[16px] leading-[24px] text-[#494949] [&_h2]:text-[24px] [&_h2]:leading-[36px] [&_h2]:font-semibold [&_h2]:mb-3 [&_h3]:text-[18.72px] [&_h3]:leading-[28.08px] [&_h3]:font-bold [&_h3]:mt-6 [&_h3]:mb-2 [&_p]:mb-[19.45px] [&_ul]:ml-5 [&_ul]:list-disc [&_ul]:mb-[22.65px] [&_ol]:ml-5 [&_ol]:list-decimal [&_ol]:mb-[22.65px] [&_a]:underline"
                dangerouslySetInnerHTML={{ __html: description }}
              />
            ),
          },
        ]
      : []),
    ...(attributes.length
      ? [
          {
            id: "tab-additional-information",
            label: t("additionalInformation"),
            content: (
              <>
                <h2 className="text-[24px] leading-[36px] font-semibold text-[#494949] mb-3">
                  {t("additionalInformation")}
                </h2>
                <table className="mt-6 w-full text-[15px] leading-[22.5px] text-[#494949]">
                  <tbody>
                    {attributes.map((a, i) => (
                      <tr key={a.id}>
                        <th
                          className={clx(
                            "w-[35%] text-left font-semibold text-[#111] pb-3 border-b border-[#eee] align-middle",
                            i > 0 && "pt-3"
                          )}
                        >
                          {a.name}
                        </th>
                        <td
                          className={clx(
                            "text-right pb-3 border-b border-[#eee]",
                            i > 0 && "pt-3"
                          )}
                        >
                          {formatValues(a)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            ),
          },
        ]
      : []),
    {
      id: "tab-reviews",
      label: t("reviews"),
      badge: reviewCount,
      content: (
        <>
          <h2 className="text-[24px] leading-[36px] font-semibold text-[#494949] mb-3">
            {t("reviews")}
          </h2>
          {reviews}
        </>
      ),
    },
  ]
  const sectionIds = sections.map((s) => s.id).join("|")

  // Stuck detection: a zero-height sentinel right above the bar.
  useEffect(() => {
    const sentinel = sentinelRef.current
    if (!sentinel) return
    const observer = new IntersectionObserver(([entry]) =>
      setStuck(!entry.isIntersecting && entry.boundingClientRect.top < 0)
    )
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [])

  // Let the site's sticky category bar step aside while this bar is stuck.
  useEffect(() => {
    const root = document.documentElement
    if (stuck) root.dataset.productTabsStuck = "true"
    else delete root.dataset.productTabsStuck
    return () => {
      delete root.dataset.productTabsStuck
    }
  }, [stuck])

  // Scroll spy: the last section whose top has reached the bar. None while
  // the page is still above the first section (as on hecten.com).
  useEffect(() => {
    const ids = sectionIds.split("|")
    const onScroll = () => {
      let current: string | null = null
      for (const id of ids) {
        const el = document.getElementById(id)
        if (el && el.getBoundingClientRect().top <= BAR_HEIGHT + 2) current = id
      }
      setActive(current)
    }
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", onScroll)
    return () => {
      window.removeEventListener("scroll", onScroll)
      window.removeEventListener("resize", onScroll)
    }
  }, [sectionIds])

  const goTo = (id: string) => {
    const el = document.getElementById(id)
    if (!el) return
    window.scrollTo({
      top: el.getBoundingClientRect().top + window.scrollY - BAR_HEIGHT + 1,
      behavior: "smooth",
    })
  }

  // The variant picked in the main form (shared through the context).
  const variant = useMemo(() => {
    const options = selected?.options ?? {}
    return product.variants?.find((v) =>
      (v.options ?? []).every(
        (o) => !!o.option_id && options[o.option_id] === o.value
      )
    )
  }, [product.variants, selected?.options])

  const inStock =
    !!variant &&
    (!variant.manage_inventory ||
      !!variant.allow_backorder ||
      (variant.inventory_quantity ?? 0) > 0)

  const handleAddToCart = async () => {
    if (!variant?.id) return
    setIsAdding(true)
    try {
      await addToCart({
        variantId: variant.id,
        quantity: selected?.quantity ?? 1,
        countryCode,
      })
    } finally {
      setIsAdding(false)
    }
  }

  return (
    // 19px + the first section's 16px bottom padding = hecten.com's 32px gap
    // between the thumbnails and the bar.
    <section className="mt-[19px] font-[system-ui]">
      <div ref={sentinelRef} aria-hidden className="h-0" />
      {/* Sticky on desktop only: below lg the site header itself is sticky
          and would sit on top of it */}
      <div className="lg:sticky top-0 z-[45] bg-white">
        <div className="content-container flex items-start justify-between h-[51px]">
          <ul className="flex overflow-x-auto no-scrollbar">
            {sections.map((s) => (
              <li key={s.id} className="mb-[3px] shrink-0">
                <a
                  href={`#${s.id}`}
                  onClick={(e) => {
                    e.preventDefault()
                    goTo(s.id)
                  }}
                  aria-current={active === s.id ? "true" : undefined}
                  className={clx(
                    "relative block pt-[15px] pb-[10px] px-[10px] text-[15px] leading-[22.5px] transition-colors",
                    active === s.id ? "text-[#111]" : "text-[#565656] hover:text-[#111]",
                    s.badge !== undefined && "pr-[34px]"
                  )}
                >
                  {s.label}
                  {s.badge !== undefined && (
                    <span className="absolute top-[17px] right-[8px] w-5 h-5 rounded-full bg-[#ff9a3c] text-white text-[10px] leading-[20px] font-bold text-center">
                      {s.badge}
                    </span>
                  )}
                  {active === s.id && (
                    <span
                      aria-hidden
                      className={clx(
                        "absolute left-[10px] top-[47.5px] h-[4px] bg-[#ff9a3c]",
                        s.badge !== undefined ? "right-[34px]" : "right-[10px]"
                      )}
                    />
                  )}
                </a>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={handleAddToCart}
            disabled={!inStock || isAdding}
            aria-busy={isAdding}
            className="max-md:hidden mt-[9px] shrink-0 rounded-[4px] bg-[#ff6f3c] text-white text-[14px] leading-[14px] font-bold tracking-[-0.3px] px-[17px] py-[10.5px] transition-opacity disabled:opacity-30 disabled:cursor-not-allowed hover:opacity-90"
          >
            {variant && !inStock ? ta("outOfStock") : ta("addToCart")}
          </button>
        </div>
      </div>

      <div className="border-t border-[#f5f5f5]">
        <div className="content-container">
          {sections.map((s) => (
            <div key={s.id} id={s.id} className="px-[42px] max-md:px-0 py-6">
              {s.content}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
