import { Metadata } from "next"
import { headers } from "next/headers"
import { notFound } from "next/navigation"
import { createTranslator } from "next-intl"
import { cache } from "react"
import { FaHeart } from "react-icons/fa6"
import { defaultLocale, locales } from "@i18n/routing"
import {
  getCompanyInformation,
  getSiteBrandInformation,
} from "@lib/data/information"
import {
  MAINTENANCE_ACTIVE_HEADER,
  MAINTENANCE_LOCALE_HEADER,
  MAINTENANCE_STATE_HEADER,
  MaintenanceState,
  normalizeMaintenanceState,
} from "@lib/util/maintenance"
import ExpectedBack from "@modules/maintenance/components/expected-back"
import RefreshButton from "@modules/maintenance/components/refresh-button"

// Rendered per request: the middleware serves this page with a 503, so it must
// never be prerendered or cached as a regular page.
export const dynamic = "force-dynamic"

const FALLBACK_BRAND_NAME = "Hecten"
const FALLBACK_LOGO = "/logo.jpg"
const FALLBACK_EMAIL = "customer@hecten.com"
// The page must render even when the backend is slow or down.
const BACKEND_TIMEOUT_MS = 2000

const withTimeout = async <T,>(
  promise: Promise<T>,
  ms: number,
  fallback: T
): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      promise,
      new Promise<T>((resolve) => {
        timer = setTimeout(() => resolve(fallback), ms)
      }),
    ])
  } finally {
    if (timer) {
      clearTimeout(timer)
    }
  }
}

const parseState = (raw: string | null): MaintenanceState => {
  try {
    return normalizeMaintenanceState(
      raw ? JSON.parse(decodeURIComponent(raw)) : null
    )
  } catch {
    return normalizeMaintenanceState(null)
  }
}

// Shared by generateMetadata and the page. Returns null unless the request
// came through the middleware's maintenance gate.
const getContext = cache(async () => {
  const requestHeaders = await headers()
  if (requestHeaders.get(MAINTENANCE_ACTIVE_HEADER) !== "1") {
    return null
  }

  const requestedLocale = requestHeaders.get(MAINTENANCE_LOCALE_HEADER)?.toLowerCase()
  const locale =
    locales.find((candidate) => candidate === requestedLocale) ?? defaultLocale

  const messages = (await import(`../../../messages/${locale}.json`)).default

  return {
    locale,
    state: parseState(requestHeaders.get(MAINTENANCE_STATE_HEADER)),
    t: createTranslator({ locale, messages, namespace: "Maintenance" }),
    tFooter: createTranslator({ locale, messages, namespace: "Footer.Legal" }),
  }
})

export async function generateMetadata(): Promise<Metadata> {
  const context = await getContext()
  if (!context) {
    return {}
  }

  return {
    title: context.t("metaTitle"),
    robots: { index: false, follow: false },
  }
}

export default async function MaintenancePage() {
  const context = await getContext()
  if (!context) {
    notFound()
  }

  const { locale, state, t, tFooter } = context
  const [brand, company] = await Promise.all([
    withTimeout(getSiteBrandInformation(), BACKEND_TIMEOUT_MS, {}),
    withTimeout(getCompanyInformation(), BACKEND_TIMEOUT_MS, {}),
  ])

  const brandName = brand?.name || FALLBACK_BRAND_NAME
  const email = company?.email || FALLBACK_EMAIL
  const currentYear = new Date().getFullYear()

  return (
    <div
      lang={locale}
      className="flex min-h-screen flex-col bg-white font-[system-ui] text-black"
    >
      {/* Same grey strip as the shop's top bar */}
      <div className="bg-[#f8f8f8] text-[14px] leading-[21px]">
        <p
          role="status"
          className="content-container flex h-[33px] items-center justify-center truncate"
        >
          {t("banner")}
        </p>
      </div>

      <header className="border-b border-[#eee]">
        <div className="content-container flex h-[77px] items-center justify-center">
          {/* Plain <img>: a backend-provided logo URL must never break this page. */}
          <img
            src={brand?.logo || FALLBACK_LOGO}
            alt={brandName}
            width={156}
            height={100}
            className="h-auto w-[104.52px] object-contain"
          />
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center bg-[linear-gradient(0deg,#fff_0%,rgba(0,0,0,0.07)_100%)] px-5 py-16">
        <div className="flex w-full max-w-[600px] flex-col items-center text-center">
          <img
            src="/hecten-icon.svg"
            alt=""
            width={100}
            height={69}
            className="mb-8 h-auto w-[90px]"
          />
          <p className="pl-[12.8px] text-[12.8px] font-bold uppercase leading-[19.2px] tracking-[12.8px]">
            {brandName}
          </p>
          <h1 className="mt-4 text-[28px] leading-[38px] md:text-[34px] md:leading-[44px]">
            {state.title ?? t("title")}
          </h1>
          <p className="mt-4 whitespace-pre-line text-[16px] leading-[26px] text-[#666]">
            {state.message ?? t("message")}
          </p>

          {state.expected_end_at && (
            <ExpectedBack
              label={t("expectedBack")}
              iso={state.expected_end_at}
              locale={locale}
            />
          )}

          <div className="mt-8 flex flex-col items-center gap-3">
            <RefreshButton label={t("refreshButton")} />
            <p className="text-[14px] leading-[22px] text-[#666]">
              {t("refreshNote")}
            </p>
          </div>

          <div className="mt-10 w-full border-t border-[#ccc] pt-8">
            <h2 className="text-[20.8px] font-semibold leading-[31.2px]">
              {t("contactTitle")}
            </h2>
            <p className="mt-2 text-[16px] leading-[24px] text-[#666]">
              {t("contactText")}{" "}
              <a
                href={`mailto:${email}`}
                className="break-all font-medium text-black underline underline-offset-2 duration-300 hover:text-[#ef7a4c]"
              >
                {email}
              </a>
            </p>
          </div>
        </div>
      </main>

      <footer className="border-t border-[#ccc] bg-[#f8f8f8] py-5 text-center text-[13.6px] leading-[20.4px]">
        <p className="content-container flex items-center justify-center gap-x-[5px]">
          <FaHeart aria-hidden className="shrink-0 text-[11px]" />
          {tFooter("tagline")}
        </p>
        <p className="content-container mt-1 text-[#666]">
          &copy; 2020-{currentYear} {tFooter("rights")}
        </p>
      </footer>
    </div>
  )
}
