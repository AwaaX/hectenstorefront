"use client"

import { useEffect, useRef, useState } from "react"
import { InstantSearch, useHits, useSearchBox } from "react-instantsearch"
import { useLocale, useTranslations } from "next-intl"

import { SEARCH_INDEX_NAME, searchClient } from "@lib/config"
import LocaleSearchConfig from "@modules/search/components/locale-search-config"
import { normalizeLocaleToApi } from "@lib/util/locale"
import { useRouter } from "@i18n/navigation"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Image from "next/image"
import { RxCross2 } from "react-icons/rx"
import { SearchIcon } from "@modules/common/icons/header-icons"
import { ProductHit } from "@modules/search/components/hit"

// Few enough rows that the "See all" button is visible without scrolling
const MAX_HITS = 5

// Fixed 55x55 thumbnail; the placeholder never grows past the row
const Thumb = ({ url, alt }: { url: string; alt: string }) => {
  const [loaded, setLoaded] = useState(false)
  return (
    <div className="relative w-full h-full overflow-hidden">
      {!loaded && <div className="absolute inset-0 animate-pulse bg-[#f2f2f2]" />}
      <Image
        src={url}
        alt={alt}
        fill
        sizes="55px"
        onLoad={() => setLoaded(true)}
        className={`object-contain duration-300 ${loaded ? "opacity-100" : "opacity-0"}`}
      />
    </div>
  )
}

// Grey rows shaped like results, while the first results load
const ResultsSkeleton = ({ label }: { label: string }) => (
  <div role="status" aria-label={label}>
    {Array.from({ length: 3 }, (_, i) => (
      <div key={i} className="flex p-[10px] border-b border-[#eee] last:border-b-0">
        <div className="shrink-0 w-[55px] h-[55px] animate-pulse bg-[#f2f2f2]" />
        <div className="flex-1 flex flex-col justify-center gap-y-2 px-[10px]">
          <div className="h-[12px] w-3/5 animate-pulse rounded bg-[#ececec]" />
          <div className="h-[10px] w-4/5 animate-pulse rounded bg-[#f2f2f2]" />
        </div>
      </div>
    ))}
  </div>
)

const panelClass =
  "absolute left-0 right-0 top-full mt-[6px] bg-white border border-[#e5e5e5] rounded-[6px] overflow-hidden shadow-[0_12px_28px_-10px_rgba(0,0,0,0.18)] font-[system-ui]"

const Results = ({
  query,
  onNavigate,
  onLoadingChange,
}: {
  query: string
  onNavigate: () => void
  onLoadingChange: (loading: boolean) => void
}) => {
  const t = useTranslations("Search")
  const locale = useLocale()
  const normalizedLocale = normalizeLocaleToApi(locale)
  const { refine } = useSearchBox()
  const { hits, results } = useHits<ProductHit>()

  useEffect(() => {
    refine(query)
  }, [query, refine])

  const trimmed = query.trim()
  // Before the first response, InstantSearch hands back placeholder results
  // flagged `__isArtificial` (query "", no hits): that is still loading, so
  // the first focus shows the skeleton instead of nothing
  const isLoading =
    !results ||
    Boolean((results as { __isArtificial?: boolean }).__isArtificial) ||
    results.query !== query

  useEffect(() => {
    onLoadingChange(isLoading)
  }, [isLoading, onLoadingChange])
  const localized = (hit: ProductHit) => ({
    title:
      locale === "fr-fr"
        ? hit.title
        : hit.locales?.[normalizedLocale]?.title || hit.title,
    handle:
      locale === "fr-fr"
        ? hit.handle
        : hit.locales?.[normalizedLocale]?.handle || hit.handle,
    description:
      locale === "fr-fr"
        ? hit.description
        : hit.locales?.[normalizedLocale]?.description || hit.description,
  })

  // First load: skeleton rows instead of an empty, collapsed panel
  if (isLoading && hits.length === 0) {
    return (
      <div className={panelClass}>
        <ResultsSkeleton label={t("Dropdown.searching")} />
      </div>
    )
  }

  if (!isLoading && trimmed && hits.length === 0) {
    return (
      <div className={panelClass}>
        <p className="py-8 text-center text-[13px] leading-[20px] text-[#323232]">
          {t("ShowAll.noResults")}
        </p>
      </div>
    )
  }

  // Nothing to show: no panel at all (no empty bordered strip)
  if (hits.length === 0) return null

  return (
    // The panel stays solid white; only the previous results fade (behind a
    // white veil) while the next ones load, so the page never shows through
    <div className={panelClass} aria-busy={isLoading}>
      <div
        aria-hidden
        className={`pointer-events-none absolute inset-0 z-10 bg-white transition-opacity duration-200 ${
          isLoading ? "opacity-50" : "opacity-0"
        }`}
      />
      <ul>
        {hits.slice(0, MAX_HITS).map((hit) => {
          const { title, handle, description: rawDescription } = localized(hit)
          const description = rawDescription?.replace(/<[^>]*>/g, " ").trim()
          return (
            <li key={hit.id} className="border-b border-[#d6d6d6]">
              <LocalizedClientLink
                href={{ pathname: "/products/[handle]", params: { handle } }}
                onClick={onNavigate}
                className="flex p-[10px] text-[#323232]"
                data-testid="search-result"
              >
                <div className="shrink-0 w-[60px] h-[65px] py-[5px] pr-[5px]">
                  {hit.thumbnail && <Thumb url={hit.thumbnail} alt={title} />}
                </div>
                <div className="min-w-0 flex-1 flex flex-col justify-center px-[10px]">
                  <h3
                    className="text-[13px] leading-[18.2px] font-bold"
                    data-testid="search-result-title"
                  >
                    {title}
                  </h3>
                  {description && (
                    <p className="text-[13px] leading-[20px] truncate">
                      {description}
                    </p>
                  )}
                </div>
              </LocalizedClientLink>
            </li>
          )
        })}
      </ul>
      {hits.length > 0 && (
        <LocalizedClientLink
          href={
            trimmed
              ? { pathname: "/results/[query]", params: { query: trimmed } }
              : "/products"
          }
          onClick={onNavigate}
          className="block h-[40px] bg-[#373636] text-center text-[11px] leading-[40px] font-semibold uppercase tracking-[0.22px] text-white"
        >
          {t("Dropdown.viewAll")}
        </LocalizedClientLink>
      )}
    </div>
  )
}

/**
 * Inline header search. Typing filters products in a dropdown panel under the
 * field. Search is only initialised after the first focus to avoid a request
 * on every page load.
 */
export default function HeaderSearch({ compact = false }: { compact?: boolean }) {
  const t = useTranslations("NavBar.Main.IconMenu")
  const router = useRouter()
  const [value, setValue] = useState("")
  const [open, setOpen] = useState(false)
  const [activated, setActivated] = useState(false)
  const [loading, setLoading] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  const openPanel = () => {
    setActivated(true)
    setOpen(true)
  }

  const close = () => {
    setOpen(false)
    inputRef.current?.blur()
  }

  const onNavigate = () => {
    setOpen(false)
    setValue("")
  }

  // Close on Escape or on a click outside the search field and panel
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close()
    const onPointerDown = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener("keydown", onKey)
    document.addEventListener("mousedown", onPointerDown)
    return () => {
      document.removeEventListener("keydown", onKey)
      document.removeEventListener("mousedown", onPointerDown)
    }
  }, [open])

  return (
    <div ref={containerRef} className="relative z-[70] w-full">
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault()
            const q = value.trim()
            if (!q) return
            router.push({ pathname: "/results/[query]", params: { query: q } })
            onNavigate()
            inputRef.current?.blur()
          }}
          className={`flex items-center gap-x-[14px] ${compact ? "h-[44px]" : "h-[55px]"} pl-[18px] pr-[10px] bg-[#f8f8f8] border border-[#f8f8f8] rounded-[4.8px] focus-within:border-[#999] focus-within:shadow-[0_1px_2px_0_rgba(0,0,0,0.05)]`}
        >
          {/* Spinner in place of the search icon while results load */}
          {open && loading ? (
            <span
              aria-hidden
              className="shrink-0 h-[16px] w-[16px] rounded-full border-2 border-[#e2e2e2] border-t-[#ef7a4c] animate-spin"
            />
          ) : (
            <SearchIcon className="shrink-0 text-[#ccc]" />
          )}
          <input
            ref={inputRef}
            type="search"
            value={value}
            onChange={(e) => {
              setValue(e.target.value)
              if (!open) openPanel()
            }}
            onFocus={openPanel}
            placeholder={t("Search")}
            aria-label={t("Search")}
            autoComplete="off"
            spellCheck={false}
            className="search-input-no-clear flex-1 min-w-0 p-0 border-0 shadow-none bg-transparent font-[Arial] text-[13.33px] text-black placeholder:text-[#999] focus:outline-none"
          />
          {/* Mobile only: clears the query and closes the results */}
          {compact && (value || open) && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                setValue("")
                close()
              }}
              className="shrink-0 p-1 text-[18px] text-[#666]"
            >
              <RxCross2 />
            </button>
          )}
        </form>

        {activated && (
          // The panel's frame lives in <Results>, so it only appears with
          // something in it (skeleton, results or "no results")
          <div className={open ? "" : "hidden"}>
            <InstantSearch
              indexName={SEARCH_INDEX_NAME}
              searchClient={searchClient}
            >
              <LocaleSearchConfig />
              <Results
                query={value}
                onNavigate={onNavigate}
                onLoadingChange={setLoading}
              />
            </InstantSearch>
          </div>
        )}
    </div>
  )
}
