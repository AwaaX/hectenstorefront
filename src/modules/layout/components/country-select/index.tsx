"use client"

import {
  Listbox,
  ListboxButton,
  ListboxOption,
  ListboxOptions,
  Transition,
} from "@headlessui/react"
import { Fragment, useEffect, useMemo, useRef, useState, useTransition } from "react"
import { createPortal } from "react-dom"
import ReactCountryFlag from "react-country-flag"

import { StateType } from "@lib/hooks/use-toggle-state"
import { useParams } from "next/navigation"
import { getPathname, usePathname } from "@i18n/routing"
import { updateRegion } from "@lib/data/cart"
import { getLocalizedProductHandle } from "@lib/data/products"
import { getLocalizedCategoryHandle } from "@lib/data/categories"
import { HttpTypes } from "@medusajs/types"
import { IoIosArrowDown } from "react-icons/io"
import {
  getLocaleFromRegion,
  extractCountryCode,
  hasStorefrontLocale,
} from "@lib/util/locale"

type SwitchHref = Parameters<typeof getPathname>[0]["href"]

/**
 * Country names as hecten.com lists them (in each country's own language),
 * in hecten.com's order. Countries not listed fall back to the backend name.
 */
const COUNTRY_LABELS: Record<string, string> = {
  us: "United States",
  es: "España",
  de: "Deutschland",
  fr: "France",
  it: "Italia",
  nl: "Nederland",
  pt: "Portugal",
  se: "Svenska",
}
const COUNTRY_ORDER = Object.keys(COUNTRY_LABELS)
const countryRank = (cc?: string) => {
  const i = COUNTRY_ORDER.indexOf(cc?.toLowerCase() ?? "")
  return i === -1 ? COUNTRY_ORDER.length : i
}

type CountryOption = {
  country: string
  region: string
  label: string
}

type CountrySelectProps = {
  toggleState: StateType
  regions: HttpTypes.StoreRegion[]
  /** "native" renders a plain <select> using the browser's own dropdown */
  variant?: "listbox" | "native"
}

const CountrySelect = ({
  toggleState,
  regions,
  variant = "listbox",
}: CountrySelectProps) => {
  const [current, setCurrent] = useState<CountryOption | undefined>(undefined)
  const containerRef = useRef<HTMLDivElement>(null)
  // Pending from the moment a country is picked until the redirect to the new
  // locale's URL has rendered (the server action's redirect runs inside the
  // transition), so the progress bar covers the whole switch.
  const [isSwitching, startSwitch] = useTransition()

  const params = useParams()
  const locale = params.locale as string | undefined
  const countryCode = locale ? extractCountryCode(locale) : ""
  // next-intl's usePathname returns the INTERNAL pathname template
  // (e.g. "/products/[handle]"), regardless of the localized URL shown in the
  // browser ("/es-es/productos/…"). Combined with useParams() we can rebuild the
  // equivalent URL for any other locale.
  const internalPathname = usePathname()

  const { state, close, open, toggle } = toggleState

  const options = useMemo(() => {
    return regions
      ?.map((r) => {
        // Shipping-only countries have no storefront to switch to
        return r.countries
          ?.filter((c) => c.iso_2 && hasStorefrontLocale(r, c.iso_2))
          .map((c) => ({
            country: c.iso_2 || "",
            region: r.id || "",
            label: COUNTRY_LABELS[(c.iso_2 ?? "").toLowerCase()] || c.display_name || "",
          }))
      })
      .flat()
      .filter((o) => o?.country && o?.region && o?.label)
      .sort(
        (a, b) =>
          countryRank(a?.country) - countryRank(b?.country) ||
          (a?.label ?? "").localeCompare(b?.label ?? "")
      )
  }, [regions])

  useEffect(() => {
    if (countryCode) {
      const option = options?.find((o) => o?.country === countryCode)
      if (option) {
        setCurrent(option)
      }
    }
  }, [options, countryCode])

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        close()
      }
    }

    if (state) {
      document.addEventListener("mousedown", handleClickOutside)
      return () => {
        document.removeEventListener("mousedown", handleClickOutside)
      }
    }
  }, [state, close])

  const handleChange = async (option: CountryOption) => {
    const targetCountry = option.country
    const targetRegion = regions?.find((r) => r.id === option.region)
    const targetLocale = getLocaleFromRegion(targetRegion, targetCountry)

    // Default: keep the same page. For dynamic routes, carry the current route
    // params across (they're locale-independent, e.g. order ids) unless a
    // translation is resolved below.
    const { locale: _currentLocale, ...routeParams } = params
    let href: SwitchHref = internalPathname.includes("[")
      ? ({ pathname: internalPathname, params: routeParams } as SwitchHref)
      : (internalPathname as SwitchHref)

    try {
      if (
        internalPathname === "/products/[handle]" &&
        typeof params.handle === "string"
      ) {
        const localizedHandle = await getLocalizedProductHandle({
          currentHandle: decodeURIComponent(params.handle),
          sourceCountryCode: countryCode || "",
          targetCountryCode: targetCountry,
          locale: targetLocale,
        })

        href = localizedHandle
          ? {
              pathname: "/products/[handle]",
              params: { handle: localizedHandle },
            }
          : "/products"
      } else if (
        internalPathname === "/[...category]" &&
        Array.isArray(params.category)
      ) {
        // Localize every segment of the category path (parent handles
        // included), not just the leaf, so nested categories resolve to
        // their fully localized path in the target locale.
        const localizedSegments = await Promise.all(
          params.category.map((segment) =>
            getLocalizedCategoryHandle({
              currentHandle: decodeURIComponent(segment),
              locale: targetLocale,
              targetCountryCode: targetCountry,
            })
          )
        )

        href = localizedSegments.every(
          (segment): segment is string => !!segment
        )
          ? {
              pathname: "/[...category]",
              params: {
                category: localizedSegments,
              },
            }
          : "/products"
      }
    } catch (error) {
      console.error(
        "Failed to resolve the localized path while switching region:",
        error
      )
      href = "/products"
    }

    await updateRegion(option.region, href, targetLocale)
  }

  // While switching: a subtle blur over the page (which also blocks clicks on
  // the old country's page) and an indeterminate bar across the top.
  const progressBar =
    isSwitching && typeof document !== "undefined"
      ? createPortal(
          <>
            <div
              aria-hidden
              className="country-switch-overlay fixed inset-0 z-[1999] bg-white/30 backdrop-blur-[3px] cursor-progress"
            />
            <div
              role="progressbar"
              aria-label="Switching country"
              className="fixed top-0 inset-x-0 z-[2000] h-[5px] overflow-hidden bg-[#ff9a3c]/25"
            >
              {/* A wide segment in the stronger add-to-cart orange, with a soft
                  glow so the bar reads over any page */}
              <div className="country-switch-progress absolute inset-y-0 left-0 w-2/5 bg-[#ff6f3c] shadow-[0_0_10px_2px_rgba(255,111,60,0.6)]" />
            </div>
          </>,
          document.body
        )
      : null

  if (variant === "native") {
    return (
      <div className="relative">
        {progressBar}
        <select
          aria-label="Country"
          aria-busy={isSwitching}
          disabled={isSwitching}
          value={current?.country ?? countryCode ?? ""}
          onChange={(e) => {
            const option = options?.find((o) => o?.country === e.target.value)
            if (option) {
              setCurrent(option)
              startSwitch(() => handleChange(option))
            }
          }}
          className="appearance-none h-[26px] max-w-full pl-[9px] pr-[40px] bg-white border border-[#d2d6dc] rounded-[5px] shadow-[0_1px_2px_0_rgba(0,0,0,0.05)] font-[system-ui] text-[13px] text-black cursor-pointer focus:outline-none disabled:cursor-progress disabled:opacity-60"
        >
          {options?.map((o) => (
            <option key={o?.country} value={o?.country}>
              {o?.label}
            </option>
          ))}
        </select>
        <span
          aria-hidden
          className="pointer-events-none absolute right-[9px] top-1/2 -translate-y-1/2 border-x-[4px] border-x-transparent border-t-[5px] border-t-[#888]"
        />
      </div>
    )
  }

  return (
    <div className="relative" ref={containerRef}>
      {progressBar}
      <Listbox
        as="span"
        onChange={(option: CountryOption) => startSwitch(() => handleChange(option))}
        disabled={isSwitching}
        defaultValue={
          countryCode
            ? options?.find((o) => o?.country === countryCode)
            : undefined
        }
      >
        <ListboxButton className="py-1 focus:outline-none" onClick={toggle}>
          {current && (
            <span className="txt-compact-small flex items-center gap-x-2">
              {/* @ts-ignore */}
              <ReactCountryFlag
                svg
                style={{
                  width: "16px",
                  height: "16px",
                }}
                countryCode={current.country ?? ""}
                alt={current.country}
              />
              {current.label}
              <IoIosArrowDown className="group-hover:text-hoverGray " />
            </span>
          )}
        </ListboxButton>
        <div className="flex absolute right-0 w-full min-w-[180px]">
          <Transition
            show={state}
            as={Fragment}
            enter="transition ease-in duration-150"
            enterFrom="opacity-0 translate-y-10"
            enterTo="opacity-100 translate-y-0"
            leave="transition ease-in duration-150"
            leaveFrom="opacity-100 translate-y-0"
            leaveTo="opacity-0 translate-y-10"
          >
            <ListboxOptions
              className="absolute -top-[calc(100%-8px)] left-0 xsmall:left-auto xsmall:right-0 max-h-[442px] overflow-y-scroll z-[900] bg-white drop-shadow-md text-small-regular uppercase text-black no-scrollbar rounded-rounded w-full focus:outline-none"
              static
            >
              {options?.map((o, index) => {
                return (
                  <ListboxOption
                    key={index}
                    value={o}
                    className="py-2 hover:bg-gray-200 px-3 cursor-pointer flex items-center gap-x-2"
                  >
                    {/* @ts-ignore */}
                    <ReactCountryFlag
                      svg
                      style={{
                        width: "16px",
                        height: "16px",
                      }}
                      countryCode={o?.country ?? ""}
                    />{" "}
                    {o?.label}
                  </ListboxOption>
                )
              })}
            </ListboxOptions>
          </Transition>
        </div>
      </Listbox>
    </div>
  )
}

export default CountrySelect
