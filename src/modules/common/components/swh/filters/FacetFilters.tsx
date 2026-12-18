"use client"

import React, { useCallback, useEffect, useState, useTransition } from "react"
// Next's own router and pathname (the real path, locale prefix included), as
// in ProductsListingsPage.
import { usePathname, useRouter, useSearchParams } from "next/navigation"

import { getColorSwatch } from "@lib/util/product-options"
import NavigationOverlay from "@modules/common/components/navigation-overlay"
import type { StoreFacet, StoreFacetItem } from "types/facets"

/** "<facet handle>" -> selected item handles, as the UI shows them right now. */
type Selection = Record<string, string[]>

const selectionOf = (facets: StoreFacet[]): Selection =>
  Object.fromEntries(
    facets.map((f) => [f.handle, f.items.filter((i) => i.selected).map((i) => i.handle)])
  )

/**
 * The filter blocks of a listing page, from the backend facet module: one
 * block per filter, each choice with its product count. Selections live in
 * the URL as `?<filter>=<choice>,<choice>`: choices combine with OR inside a
 * filter and AND across filters; counts already account for that.
 *
 * A click shows its choice at once (optimistically) and blurs the page with
 * a progress bar until the filtered page has rendered.
 */
const FacetFilters = ({ facets }: { facets: StoreFacet[] }) => {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [isPending, startTransition] = useTransition()

  const [selection, setSelection] = useState<Selection>(() => selectionOf(facets))
  // The server's answer is the truth once it arrives.
  useEffect(() => setSelection(selectionOf(facets)), [facets])

  const toggle = useCallback(
    (facet: StoreFacet, item: StoreFacetItem) => {
      const current = selection[facet.handle] ?? []
      const next = current.includes(item.handle)
        ? current.filter((h) => h !== item.handle)
        : [...current, item.handle]
      setSelection((s) => ({ ...s, [facet.handle]: next }))

      // The URL names filters and choices in the shop's language (?colour=white)
      const key = facet.param ?? facet.handle
      const names = next.map((h) => facet.items.find((i) => i.handle === h)?.param ?? h)
      const params = new URLSearchParams(searchParams)
      params.delete(facet.handle)
      if (next.length) params.set(key, names.join(","))
      else params.delete(key)
      params.set("page", "1")
      startTransition(() => {
        router.push(`${pathname}?${params.toString()}`, { scroll: false })
      })
    },
    [selection, searchParams, pathname, router]
  )

  if (!facets.length) return null

  return (
    <div aria-busy={isPending}>
      <NavigationOverlay active={isPending} label="Applying filters" />
      {facets.map((facet) => {
        const props: ListProps = {
          facet,
          selected: new Set(selection[facet.handle] ?? []),
          onToggle: toggle,
        }
        return (
          <section key={facet.id} className="border-t border-gray-200 py-6">
            <h3 className="text-[18px] leading-6 font-semibold mb-4 text-[#111]">{facet.title}</h3>
            {facet.ui_type === "swatch" ? (
              <SwatchList {...props} />
            ) : facet.ui_type === "pills" ? (
              <PillList {...props} />
            ) : (
              <CheckboxList {...props} />
            )}
          </section>
        )
      })}
    </div>
  )
}

type ListProps = {
  facet: StoreFacet
  selected: Set<string>
  onToggle: (facet: StoreFacet, item: StoreFacetItem) => void
}

/** A choice nobody can reach with the other selections stays visible but inert. */
const isDisabled = (item: StoreFacetItem, selected: boolean) => item.count === 0 && !selected

/** The count, right after the choice's name: "Cotton (4)". */
const Count = ({ value }: { value: number }) => (
  <span className="ml-1 text-[14px] font-normal tabular-nums text-gray-500">({value})</span>
)

const CheckboxList = ({ facet, selected, onToggle }: ListProps) => (
  <ul className="space-y-1">
    {facet.items.map((item) => {
      const checked = selected.has(item.handle)
      const disabled = isDisabled(item, checked)
      const id = `facet-${facet.handle}-${item.handle}`
      return (
        <li key={item.id}>
          <label
            htmlFor={id}
            className={`group flex items-center gap-3 rounded-md py-1.5 select-none ${
              disabled ? "cursor-not-allowed opacity-45" : "cursor-pointer"
            }`}
          >
            <input
              type="checkbox"
              id={id}
              checked={checked}
              disabled={disabled}
              onChange={() => onToggle(facet, item)}
              className="peer sr-only"
            />
            {/* Hecten checkbox: dark outline, orange when ticked */}
            <span
              aria-hidden
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] border-[1.5px] transition-colors duration-150 peer-focus-visible:ring-2 peer-focus-visible:ring-[#ff9a3c] peer-focus-visible:ring-offset-2 ${
                checked
                  ? "border-[#ff9a3c] bg-[#ff9a3c]"
                  : `border-[#111] bg-white ${disabled ? "" : "group-hover:border-[#ff9a3c]"}`
              }`}
            >
              <svg
                viewBox="0 0 16 16"
                className={`h-3.5 w-3.5 text-white transition-opacity ${checked ? "opacity-100" : "opacity-0"}`}
                fill="none"
                stroke="currentColor"
                strokeWidth={2.4}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M3.5 8.5l3 3 6-7" />
              </svg>
            </span>
            <span
              className={`text-[15px] leading-6 font-medium transition-colors ${
                checked ? "text-[#111]" : disabled ? "text-gray-500" : "text-[#111] group-hover:text-[#ff9a3c]"
              }`}
            >
              {item.label}
              <Count value={item.count} />
            </span>
          </label>
        </li>
      )
    })}
  </ul>
)

const PillList = ({ facet, selected, onToggle }: ListProps) => (
  <div className="flex flex-wrap gap-2.5">
    {facet.items.map((item) => {
      const on = selected.has(item.handle)
      return (
        <button
          key={item.id}
          type="button"
          aria-pressed={on}
          disabled={isDisabled(item, on)}
          onClick={() => onToggle(facet, item)}
          className={`inline-flex items-center gap-1.5 h-10 px-4 rounded-full border-[1.5px] text-[15px] font-medium transition-colors duration-150 disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff9a3c] focus-visible:ring-offset-2 ${
            on
              ? "border-[#ff9a3c] bg-[#ff9a3c] text-white"
              : "border-gray-300 bg-white text-[#111] hover:border-[#ff9a3c]"
          }`}
        >
          {item.label}
          <span className={`text-[13px] tabular-nums ${on ? "text-white/85" : "text-gray-500"}`}>
            {item.count}
          </span>
        </button>
      )
    })}
  </div>
)

/**
 * The backend's swatch (the merchant's own, a value's default swatch, or a
 * group's automatic gradient), else one drawn from the item's English colour
 * names: a single colour, or a gradient of a group's colours.
 */
const swatchCss = (item: StoreFacetItem): string | null => {
  if (item.swatch?.css) return item.swatch.css
  const colours = [
    ...new Set(
      [...item.values, item.label]
        .map((v) => getColorSwatch(v))
        .filter((c): c is string => !!c)
    ),
  ]
  if (!colours.length) return null
  if (colours.length === 1) return colours[0]
  const step = 100 / (colours.length - 1)
  return `linear-gradient(135deg, ${colours
    .map((c, i) => `${c} ${Math.round(i * step)}%`)
    .join(", ")})`
}

/** Swatches with their name under them, so colours read without hovering. */
const SwatchList = ({ facet, selected, onToggle }: ListProps) => (
  <div className="grid grid-cols-4 gap-x-2 gap-y-3">
    {facet.items.map((item) => {
      const css = swatchCss(item)
      const on = selected.has(item.handle)
      const disabled = isDisabled(item, on)
      return (
        <button
          key={item.id}
          type="button"
          title={`${item.label} (${item.count})`}
          aria-pressed={on}
          disabled={disabled}
          onClick={() => onToggle(facet, item)}
          className="group flex flex-col items-center gap-1.5 disabled:opacity-35 disabled:cursor-not-allowed focus-visible:outline-none"
        >
          <span
            aria-hidden
            className={`flex h-10 w-10 items-center justify-center rounded-full border border-gray-300 transition-shadow duration-150 group-focus-visible:ring-2 group-focus-visible:ring-[#ff9a3c] group-focus-visible:ring-offset-2 ${
              on
                ? "ring-2 ring-[#ff9a3c] ring-offset-2"
                : disabled
                  ? ""
                  : "group-hover:ring-2 group-hover:ring-gray-300 group-hover:ring-offset-2"
            }`}
            style={{ background: css ?? "#f3f3f3", backgroundSize: "cover", backgroundPosition: "center" }}
          >
            {!css && <span className="text-[11px] font-semibold text-gray-600">{item.label.slice(0, 2)}</span>}
          </span>
          <span
            className={`max-w-full truncate text-[13px] leading-4 ${
              on ? "font-semibold text-[#111]" : "text-gray-700"
            }`}
          >
            {item.label}
          </span>
        </button>
      )
    })}
  </div>
)

export default FacetFilters
