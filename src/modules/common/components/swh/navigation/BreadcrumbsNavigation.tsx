"use client"

import React from "react"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { useTranslations } from "next-intl"

interface BreadcrumbsNavigationProps {
  /** Page title for the breadcrumb */
  title?: string
  localizeTitle?: boolean
  hideMainTitle?: boolean
  /** Category name (not handle) - already resolved */
  parents?: { name: string; handle: string }[]
}

/**
 * Breadcrumb navigation component
 * Displays hierarchical navigation path for user orientation
 */
const BreadcrumbsNavigation: React.FC<BreadcrumbsNavigationProps> = ({
  title,
  localizeTitle = true,
  hideMainTitle = false,
  parents,
}) => {
  const t = useTranslations("Common.Breadcrumbs")

  const currentPageTitle = localizeTitle ? t(`${title}`) : title



  // hecten.com's breadcrumb: 12-13.5px (scales with the viewport), grey with
  // dark links, " > " separators. Desktop: one line with an ellipsis when too
  // long; mobile/tablet: wraps so the whole path stays readable.
  const sep = <span aria-hidden className="text-[#666]"> &gt; </span>
  const linkClass = "text-[#111] hover:text-[#ff9a3c] duration-200"

  return (
    <div className="breadcrumb-block style-img">
      <div className="breadcrumb-main overflow-hidden">
        <nav aria-label="Breadcrumb" className="container relative font-[system-ui]">
          <p className="pt-3 pb-2 md:py-4 lg:overflow-hidden lg:text-ellipsis lg:whitespace-nowrap break-words text-[#666] text-[clamp(12px,calc(10.475px+0.3049vw),13.5px)] !leading-[1.5] [&_*]:!leading-[1.5] [&_*]:![font-size:inherit]">
            <LocalizedClientLink href={"/"} className={linkClass}>
              {t("home")}
            </LocalizedClientLink>
            {parents?.map((parent) => {
              const segments = parent.handle.split("/").filter(Boolean)
              // "/pijamas-navidenas/familiar" -> ["pijamas-navidenas", "familiar"]
              return (
                <React.Fragment key={parent.handle}>
                  {sep}
                  <LocalizedClientLink
                    href={{
                      pathname: "/[...category]",
                      params: { category: segments },
                    }}
                    className={linkClass}
                  >
                    {parent.name}
                  </LocalizedClientLink>
                </React.Fragment>
              )
            })}
            {currentPageTitle && (
              <>
                {sep}
                <span aria-current="page">{currentPageTitle}</span>
              </>
            )}
          </p>

          {/* Page Heading */}
          {!hideMainTitle && (
            <h1 className="heading2 text-left py-5">{currentPageTitle}</h1>
          )}
        </nav>
      </div>
    </div>
  )
}

export default BreadcrumbsNavigation
