"use client"

import type { ReactNode } from "react"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import type { StoreMenuItem } from "types/menu"

/**
 * Renders one menu item as a link (category items) or plain text (headings,
 * or anything the storefront doesn't know how to link yet).
 *
 * The item's `title` (the merchant's title, else the category name) is set as
 * the HTML `title` attribute, so the browser shows its own tooltip on hover.
 *
 * Category URLs use the localized `handle_path` from the API (root → self),
 * which is what the `/[...category]` route expects, so nested and flat
 * categories both resolve.
 */
export function MenuLink({
  item,
  className,
  children,
  onClick,
  ...aria
}: {
  item: StoreMenuItem
  className?: string
  children?: ReactNode
  onClick?: () => void
  "aria-haspopup"?: boolean
  "aria-expanded"?: boolean
}) {
  const classes = [className, ...item.css_classes].filter(Boolean).join(" ")
  const title = item.title?.trim() || undefined
  const content = children ?? item.label

  if (item.type === "category" && item.category?.handle_path.length) {
    return (
      <LocalizedClientLink
        href={{
          pathname: "/[...category]",
          params: { category: item.category.handle_path },
        }}
        title={title}
        className={classes}
        onClick={onClick}
        {...(item.open_in_new_tab
          ? { target: "_blank", rel: "noopener noreferrer" }
          : {})}
        {...aria}
      >
        {content}
      </LocalizedClientLink>
    )
  }

  return (
    <span title={title} className={classes}>
      {content}
    </span>
  )
}

/** A column of a mega panel: an optional heading and its links. */
export type MenuColumn = { heading: StoreMenuItem | null; links: StoreMenuItem[] }

/**
 * Groups a top item's children into columns, as on hecten.com: each heading
 * becomes a column of its links; consecutive links that sit directly under
 * the top item (no heading) share one untitled column.
 */
export function toColumns(children: StoreMenuItem[]): MenuColumn[] {
  const columns: MenuColumn[] = []
  for (const child of children) {
    if (child.type === "heading") {
      columns.push({ heading: child, links: child.children })
    } else {
      const last = columns[columns.length - 1]
      if (last && !last.heading) last.links.push(child)
      else columns.push({ heading: null, links: [child] })
    }
  }
  return columns
}

/** Mega when it has headings, unless the API says otherwise. */
export const layoutOf = (item: StoreMenuItem) =>
  item.layout ??
  (item.children.some((c) => c.type === "heading") ? "mega" : "dropdown")
