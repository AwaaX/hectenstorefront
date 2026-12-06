import parse, {
  DOMNode,
  domToReact,
  Element,
  HTMLReactParserOptions,
} from "html-react-parser"
import { getTranslations } from "next-intl/server"
import { getCompanyInformation } from "@lib/data/information"
import type { StaticPageType } from "@lib/seo/static-pages-metadata"
import {
  getCompanyInfoForTranslation,
  interpolateCompanyInfo,
} from "@lib/util/translation-company-info"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import ConsentPreferencesLink from "@modules/static-pages/components/consent-preferences-link"
import StaticPageJsonLd from "@modules/static-pages/components/static-page-json-ld"

type StaticContentPageProps = {
  pageType: StaticPageType
  namespace: string
  locale: string
  showBreadcrumb?: boolean
}

// hecten.com's link style in page content
const linkClass = "text-[#ff9a3c] underline hover:text-[#111] duration-200"

/**
 * Body links: store paths (e.g. "/customer-service") go through the localized
 * router, "#cookie-preferences" reopens the GoAdopt consent panel (hecten.com's
 * "change my personal data preferences" links), the rest stay plain anchors.
 */
const parserOptions: HTMLReactParserOptions = {
  replace(node) {
    // A type check, not instanceof: the parser can hand back nodes from its own
    // copy of domhandler
    if (node.type !== "tag" || (node as Element).name !== "a") return
    const el = node as Element
    const href = el.attribs.href ?? ""
    const children = domToReact(el.children as DOMNode[], parserOptions)

    if (href === "#cookie-preferences") {
      return (
        <ConsentPreferencesLink className={`${linkClass} text-left`}>
          {children}
        </ConsentPreferencesLink>
      )
    }
    if (href.startsWith("/")) {
      return (
        <LocalizedClientLink
          href={href as React.ComponentProps<typeof LocalizedClientLink>["href"]}
          className={linkClass}
        >
          {children}
        </LocalizedClientLink>
      )
    }
    return (
      <a href={href} className={linkClass}>
        {children}
      </a>
    )
  },
}

/**
 * Legal pages (legal notice, privacy, terms of sale, delivery, returns), laid
 * out as on hecten.com: a small "Home > Title" breadcrumb, a left-aligned
 * 32px title, then the text at the site's full content width (16px / 24px,
 * #494949, bold sub-headings, disc lists, orange links).
 */
export default async function StaticContentPage({
  pageType,
  namespace,
  locale,
  showBreadcrumb = true,
}: StaticContentPageProps) {
  const [t, companyInfo] = await Promise.all([
    getTranslations(namespace),
    getCompanyInformation(),
  ])
  const bodyContent = interpolateCompanyInfo(
    t.raw("body"),
    getCompanyInfoForTranslation(companyInfo)
  )

  return (
    <>
      <StaticPageJsonLd pageType={pageType} locale={locale} />
      <article className="content-container pt-[16px] font-[system-ui]">
        {showBreadcrumb && (
          <nav
            aria-label="Breadcrumb"
            className="!mb-[16px] text-[13.5px] leading-[20.25px] text-[#666] [&_*]:!leading-[20.25px]"
          >
            <LocalizedClientLink
              href="/"
              className="text-[#111] hover:text-[#ff9a3c] duration-200"
            >
              {t("breadcrumbHome")}
            </LocalizedClientLink>
            <span aria-hidden> &gt; </span>
            <span aria-current="page">{t("title")}</span>
          </nav>
        )}
        <h1 className="!mb-[16px] !text-[32px] !leading-[48px] !font-bold !text-[#000] break-words">
          {t("title")}
        </h1>
        <div className="text-[16px] leading-[24px] text-[#494949] break-words [&_p]:!mb-[19.452px] [&_p]:!text-[16px] [&_p]:!leading-[24px] [&_p]:!text-[#494949] [&_li]:!text-[16px] [&_li]:!leading-[24px] [&_li]:!text-[#494949] [&_strong]:font-semibold [&_ul]:mb-[22.652px] [&_ul]:ml-[20px] [&_ul]:list-disc [&_ol]:mb-[22.652px] [&_ol]:ml-[20px] [&_ol]:list-decimal">
          {parse(bodyContent, parserOptions)}
        </div>
      </article>
    </>
  )
}
