"use client"

import { ReactNode, useEffect, useRef, useState } from "react"
import { useTranslations } from "next-intl"
import { HttpTypes } from "@medusajs/types"
import { clx } from "@medusajs/ui"

import type { StoreProductAttribute } from "@lib/data/products"
import VariantDrawer from "./variant-drawer"

type Section = { id: string; label: string; badge?: number; content: ReactNode }

const BAR_HEIGHT = 51

/** Formats one attribute's values, e.g. "Gris foncé, Noir" or "27.5 cm". */
const formatValues = (a: StoreProductAttribute) =>
  (a.value_labels?.length === a.values.length ? a.value_labels : a.values)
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
  descriptionCss,
  attributes,
  reviewCount,
  reviews,
  rating,
}: {
  product: HttpTypes.StoreProduct
  /** hecten.com per-block Spectra CSS for this description, if any */
  descriptionCss?: string
  attributes: StoreProductAttribute[]
  reviewCount: number
  /** The reviews block (list + form). */
  reviews: ReactNode
  /** Review summary, shown in the variant panel. */
  rating?: { average: number; count: number } | null
}) {
  const t = useTranslations("Product.Tabs")
  const ta = useTranslations("Product.Actions")
  const [active, setActive] = useState<string | null>(null)
  const [stuck, setStuck] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const sentinelRef = useRef<HTMLDivElement>(null)

  const description = product.description?.replace(/\\n/g, "") ?? ""

  const sections: Section[] = [
    ...(description
      ? [
          {
            id: "tab-description",
            label: t("description"),
            content: (
              <>
              {descriptionCss && <style dangerouslySetInnerHTML={{ __html: descriptionCss }} />}
              <div
                className="wp-description text-[16px] leading-[24px] text-[#494949] [&_h2]:text-[24px] [&_h2]:leading-[36px] [&_h2]:font-semibold [&_h2]:mb-3 [&_h3]:text-[18.72px] [&_h3]:leading-[28.08px] [&_h3]:font-bold [&_h3]:mt-6 [&_h3]:mb-2 [&_p]:mb-[19.45px] [&_ul]:ml-5 [&_ul]:list-disc [&_ul]:mb-[22.65px] [&_ol]:ml-5 [&_ol]:list-decimal [&_ol]:mb-[22.65px] [&_a]:underline"
                dangerouslySetInnerHTML={{ __html: description }}
              />
              </>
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
                {/* One column on phones / tablets, two on desktop */}
                <dl className="mt-6 grid grid-cols-1 lg:grid-cols-2 lg:gap-x-12 text-[15px] leading-[22.5px] text-[#494949]">
                  {attributes.map((a) => (
                    <div
                      key={a.id}
                      className="flex items-baseline justify-between gap-x-6 py-3 border-b border-[#eee]"
                    >
                      <dt className="shrink-0 max-w-[50%] font-semibold text-[#111]">
                        {a.label || a.name}
                      </dt>
                      <dd className="text-right">{formatValues(a)}</dd>
                    </div>
                  ))}
                </dl>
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

  // Below lg the site header (#header) is itself sticky, so the bar sticks
  // just under it: track the header's height (it changes with the search row).
  const [headerOffset, setHeaderOffset] = useState(0)
  useEffect(() => {
    const header = document.getElementById("header")
    const mq = window.matchMedia("(max-width: 1023.98px)")
    const update = () =>
      setHeaderOffset(mq.matches && header ? header.offsetHeight : 0)
    update()
    const ro = header ? new ResizeObserver(update) : null
    if (header) ro?.observe(header)
    mq.addEventListener("change", update)
    return () => {
      ro?.disconnect()
      mq.removeEventListener("change", update)
    }
  }, [])
  const offset = headerOffset + BAR_HEIGHT

  // Stuck detection: a zero-height sentinel right above the bar, measured
  // against the line the bar sticks to (top of viewport, or under the header).
  useEffect(() => {
    const sentinel = sentinelRef.current
    if (!sentinel) return
    const observer = new IntersectionObserver(
      ([entry]) =>
        setStuck(
          !entry.isIntersecting && entry.boundingClientRect.top < headerOffset
        ),
      { rootMargin: `-${headerOffset}px 0px 0px 0px` }
    )
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [headerOffset])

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
        if (el && el.getBoundingClientRect().top <= offset + 2) current = id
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
  }, [sectionIds, offset])

  const goTo = (id: string) => {
    const el = document.getElementById(id)
    if (!el) return
    window.scrollTo({
      top: el.getBoundingClientRect().top + window.scrollY - offset + 1,
      behavior: "smooth",
    })
  }

  return (
    // 19px + the first section's 16px bottom padding = hecten.com's 32px gap
    // between the thumbnails and the bar.
    <section className="mt-[19px] font-[system-ui]">
      <div ref={sentinelRef} aria-hidden className="h-0" />
      {/* Sticky everywhere; below lg it sits under the sticky site header */}
      <div
        className="sticky z-[45] bg-white border-b border-[#ededed]"
        style={{ top: headerOffset }}
      >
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
          {/* As on hecten.com: only while the bar is stuck, always enabled;
              it opens the variant panel, which does the actual adding */}
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={drawerOpen}
            className={`${stuck ? "lg:block" : ""} hidden mt-[9px] shrink-0 rounded-[4px] bg-[#ff6f3c] text-white text-[14px] leading-[14px] font-bold tracking-[-0.3px] px-[17px] py-[10.5px] transition-opacity hover:opacity-90`}
          >
            {ta("addToCart")}
          </button>
        </div>
      </div>

      {/* The bar's own bottom border separates it from the content */}
      <div>
        <div className="content-container">
          {sections.map((s) => (
            <div key={s.id} id={s.id} className="px-[42px] max-md:px-0 py-6">
              {s.content}
            </div>
          ))}
        </div>
      </div>
      {/* Mobile / tablet: the "Add to cart" slides up from the bottom while
          the tab bar is stuck (the bar itself has no room for it) */}
      <div
        aria-hidden={!stuck}
        className={clx(
          "lg:hidden fixed inset-x-0 bottom-0 z-[46] bg-white px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))] shadow-[0_-2px_12px_0_rgba(0,0,0,0.08)] transition-transform duration-300 ease-out",
          stuck ? "translate-y-0" : "translate-y-full pointer-events-none"
        )}
      >
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={drawerOpen}
          tabIndex={stuck ? 0 : -1}
          className="w-full rounded-[4px] bg-[#ff6f3c] text-white text-[16px] leading-[16px] font-bold tracking-[-0.3px] py-[14px] transition-opacity hover:opacity-90"
        >
          {ta("addToCart")}
        </button>
      </div>
      <VariantDrawer
        product={product}
        rating={rating}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
      />
    </section>
  )
}
