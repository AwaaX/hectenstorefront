import { Metadata } from "next"
import { Suspense } from "react"
import { getTranslations } from "next-intl/server"
import {
  buildHreflangAlternates,
  getLocalizedMetadata,
} from "@lib/util/metadata"
import { extractCountryCode } from "@lib/util/locale"
import { getSiteUrl } from "@lib/util/env"
import { getCompanyInformation } from "@lib/data/information"
import {
  buildOrganizationJsonLd,
  buildWebsiteJsonLd,
} from "@lib/util/jsonld-utils"

import JsonLd from "@modules/common/components/json-ld"
import Hero from "@modules/home/components/hero"
import AudienceSection from "@modules/home/components/audience-section"
import BestSellersSection from "@modules/home/components/best-sellers-section"
import ProductCarouselSkeleton from "@modules/home/components/product-carousel/skeleton"
import FeaturedCategoriesSection from "@modules/home/components/featured-categories-section"
import FeaturedCategoriesSkeleton from "@modules/home/components/featured-categories-section/skeleton"
import StayFocusSection from "@modules/home/components/stay-focus-section"
import NewArrivalsSection from "@modules/home/components/new-arrivals-section"

/** "fr-fr" → "fr_FR", the Open Graph locale format. */
const toOgLocale = (locale: string) => {
  const [language, country] = locale.toLowerCase().split("-")
  return country ? `${language}_${country.toUpperCase()}` : language
}

/** "fr-fr" → "fr-FR". */
const toLanguageTag = (locale: string) => toOgLocale(locale).replace("_", "-")

// The homepage's publication dates (hecten.com's homepage was published on
// 2024-05-20; its content was last updated on 2026-12-03 to match the live site).
const HOME_DATE_PUBLISHED = "2024-05-20T12:22:01+02:00"
const HOME_DATE_MODIFIED = "2026-12-03T00:00:00+01:00"

async function generatePageJsonLd(
  locale: string,
  title: string,
  description: string
) {
  const baseUrl = getSiteUrl()
  const currentUrl = `${baseUrl}/${locale.toLowerCase()}`
  const companyInfo = await getCompanyInformation()

  return {
    "@context": "https://schema.org",
    "@graph": [
      buildOrganizationJsonLd(companyInfo, baseUrl),
      buildWebsiteJsonLd(companyInfo, baseUrl, currentUrl, locale),
      {
        "@type": "ImageObject",
        "@id": `${baseUrl}/og-image.jpg`,
        url: `${baseUrl}/og-image.jpg`,
        width: 1920,
        height: 800,
        inLanguage: toLanguageTag(locale),
      },
      {
        "@type": "WebPage",
        "@id": `${currentUrl}#webpage`,
        url: currentUrl,
        name: title,
        description,
        datePublished: HOME_DATE_PUBLISHED,
        dateModified: HOME_DATE_MODIFIED,
        isPartOf: { "@id": `${baseUrl}/#website` },
        about: { "@id": `${baseUrl}/#organization` },
        primaryImageOfPage: { "@id": `${baseUrl}/og-image.jpg` },
        inLanguage: toLanguageTag(locale),
      },
    ],
  }
}

export async function generateMetadata(props: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale: currentLocale } = await props.params
  const alternates = await buildHreflangAlternates(
    (locale) => `/${locale.toLowerCase()}`,
    currentLocale
  )

  const baseMetadata = await getLocalizedMetadata(
    "Metadata.Home",
    undefined,
    alternates
  )
  const baseUrl = getSiteUrl()
  const title = baseMetadata.title as string
  const description = baseMetadata.description as string
  const otherLocales = Object.keys(alternates.languages ?? {})
    .filter((l) => l !== "x-default" && l.toLowerCase() !== currentLocale.toLowerCase())
    .map(toOgLocale)

  return {
    ...baseMetadata,
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-snippet": -1,
        "max-video-preview": -1,
        "max-image-preview": "large",
      },
    },
    openGraph: {
      type: "website",
      locale: toOgLocale(currentLocale),
      alternateLocale: otherLocales,
      url: `${baseUrl}/${currentLocale.toLowerCase()}`,
      siteName: "Hecten",
      title,
      description,
      images: [
        {
          url: `${baseUrl}/og-image.jpg`,
          width: 1920,
          height: 800,
          type: "image/jpeg",
          alt: title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [`${baseUrl}/twitter-image.jpg`],
    },
  }
}

export default async function Home(props: {
  params: Promise<{ locale: string }>
}) {
  const { locale } = await props.params
  const countryCode = extractCountryCode(locale)

  const t = await getTranslations("Metadata.Home")
  const jsonLd = await generatePageJsonLd(locale, t("title"), t("description"))

  return (
    <>
      <JsonLd id="homepage-jsonld" data={jsonLd} />
      <Hero />
      <AudienceSection />
      <Suspense fallback={<ProductCarouselSkeleton />}>
        <BestSellersSection countryCode={countryCode} />
      </Suspense>
      <Suspense fallback={<FeaturedCategoriesSkeleton />}>
        <FeaturedCategoriesSection />
      </Suspense>
      <StayFocusSection />
      <Suspense fallback={<ProductCarouselSkeleton />}>
        <NewArrivalsSection countryCode={countryCode} />
      </Suspense>
    </>
  )
}
