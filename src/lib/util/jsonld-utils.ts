import { CompanyInformation } from "@lib/data/information"
import { defaultLocale, locales, pathnames } from "@i18n/routing"

/** Locales the store serves, e.g. "fr-fr" → "fr-FR". */
const toLanguageTag = (locale: string) => {
  const [language, country] = locale.toLowerCase().split("-")
  return country ? `${language}-${country.toUpperCase()}` : language
}

/** The brand facts hecten.com publishes in its Organization JSON-LD. */
const HECTEN = {
  name: "Hecten",
  alternateName: "HCT",
  description:
    "Hecten is a high-end accessories brand specializing in functional and durable items designed for comfort, organization, and everyday travel.",
  slogan: "Be organized, be better.",
  foundingDate: "2021",
  foundingLocation: "Toulouse, France",
  knowsAbout: [
    "Toiletry bags",
    "Travel accessories",
    "Travel organization",
    "Leather goods",
    "Make-up bags",
    "Vanity case",
  ],
  email: "customer@hecten.com",
  telephone: "+33756943932",
  sameAs: [
    "https://www.instagram.com/hecten.international/",
    "https://www.facebook.com/hecten/",
  ],
  areaServed: [
    "United States",
    "Spain",
    "Germany",
    "France",
    "Italy",
    "Netherlands",
    "Portugal",
    "Sweden",
  ],
} as const

/** A usable phone number, or undefined for placeholders like "N/A". */
const cleanPhone = (phone?: string) =>
  phone && /\d{6,}/.test(phone.replace(/\D/g, "")) ? phone.trim() : undefined

export function buildOrganizationJsonLd(
  companyInfo: CompanyInformation | null,
  baseUrl: string
) {
  const email = companyInfo?.email?.trim() || HECTEN.email
  const telephone = cleanPhone(companyInfo?.phone) || HECTEN.telephone

  return {
    "@type": "Organization",
    "@id": `${baseUrl}/#organization`,
    name: HECTEN.name,
    alternateName: HECTEN.alternateName,
    url: baseUrl,
    description: HECTEN.description,
    slogan: HECTEN.slogan,
    foundingDate: HECTEN.foundingDate,
    foundingLocation: { "@type": "Place", address: HECTEN.foundingLocation },
    knowsAbout: [...HECTEN.knowsAbout],
    email,
    logo: {
      "@type": "ImageObject",
      "@id": `${baseUrl}/#logo`,
      url: `${baseUrl}/logo.jpg`,
      contentUrl: `${baseUrl}/logo.jpg`,
      caption: HECTEN.name,
      width: 150,
      height: 150,
    },
    image: { "@id": `${baseUrl}/#logo` },
    sameAs: [...HECTEN.sameAs],
    contactPoint: [
      {
        "@type": "ContactPoint",
        telephone,
        email,
        contactType: "customer support",
        availableLanguage: locales.map(toLanguageTag),
        // hecten.com: Monday to Friday, 10:00–14:00 CET
        hoursAvailable: {
          "@type": "OpeningHoursSpecification",
          dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
          opens: "10:00",
          closes: "14:00",
        },
      },
    ],
    areaServed: HECTEN.areaServed.map((name) => ({ "@type": "Country", name })),
    address: {
      "@type": "PostalAddress",
      streetAddress: companyInfo?.address || "19 Allée de Brienne",
      addressLocality: companyInfo?.city || "Toulouse",
      addressRegion: "Occitanie",
      postalCode: companyInfo?.zip || "31000",
      addressCountry: "FR",
    },
    ...(companyInfo?.name && { legalName: companyInfo.name }),
  }
}

/**
 * The WebSite node. `currentUrl` is kept for callers; the node itself points at
 * the site root as on hecten.com, with a search action in the page's locale.
 */
export function buildWebsiteJsonLd(
  _companyInfo: CompanyInformation | null,
  baseUrl: string,
  _currentUrl: string,
  locale: string
) {
  const searchPath = searchPathFor(locale)

  return {
    "@type": "WebSite",
    "@id": `${baseUrl}/#website`,
    url: baseUrl,
    name: HECTEN.name,
    alternateName: HECTEN.alternateName,
    publisher: { "@id": `${baseUrl}/#organization` },
    inLanguage: toLanguageTag(locale || defaultLocale),
    ...(searchPath && {
      potentialAction: {
        "@type": "SearchAction",
        target: {
          "@type": "EntryPoint",
          urlTemplate: `${baseUrl}${searchPath}`,
        },
        "query-input": "required name=search_term_string",
      },
    }),
  }
}

/** "/fr-fr/resultats/{search_term_string}" for the locale's results route. */
const searchPathFor = (locale: string): string | null => {
  const normalized = (locale || defaultLocale).toLowerCase()
  const route = pathnames["/results/[query]"] as string | Record<string, string>
  const path = typeof route === "string" ? route : route[normalized]
  return path
    ? `/${normalized}${path.replace("[query]", "{search_term_string}")}`
    : null
}

export function buildBreadcrumbJsonLd(
  id: string,
  items: Array<{ name: string; url: string }>
) {
  return {
    "@type": "BreadcrumbList",
    "@id": id,
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      item: {
        "@id": item.url,
        name: item.name,
      },
    })),
  }
}

export function buildWebPageJsonLd(
  baseUrl: string,
  currentUrl: string,
  name: string,
  description: string,
  locale: string
) {
  return {
    "@type": "WebPage",
    "@id": currentUrl,
    url: currentUrl,
    name,
    description,
    isPartOf: { "@id": `${baseUrl}/#website` },
    about: { "@id": `${baseUrl}/#organization` },
    inLanguage: toLanguageTag(locale || defaultLocale),
    dateModified: new Date().toISOString(),
  }
}
