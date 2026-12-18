"use client"

import React, { useEffect, useRef, useState } from "react"
import * as Icon from "@phosphor-icons/react/dist/ssr"
import clsx from "clsx"
import { useTranslations } from "next-intl"

interface StickyFilterBarProps {
  onSortClick: () => void
  onFilterClick: () => void
  activeFiltersCount?: number
  sortLabel?: string
  /** Extra classes for the Filter button, e.g. to hide it where a sidebar shows the filters */
  filterButtonClassName?: string
  /**
   * When given, the Sort button opens this as a dropdown under it instead of
   * calling `onSortClick` (the side panel), e.g. on larger screens.
   */
  sortMenu?: React.ReactNode
  /** Accessible name of the Sort button / menu. */
  sortTitle?: string
}

/**
 * Sticky filter bar that displays above products grid.
 * Sort and Filter buttons with active filter count badge. On phones the two
 * buttons sit at either end of the bar.
 */
const StickyFilterBar: React.FC<StickyFilterBarProps> = ({
  onSortClick,
  onFilterClick,
  activeFiltersCount = 0,
  sortLabel,
  filterButtonClassName,
  sortMenu,
  sortTitle,
}) => {
  const t = useTranslations("Store")
  const [menuOpen, setMenuOpen] = useState(false)
  const wrapperRef = useRef<HTMLDivElement>(null)

  // Close the dropdown on an outside click or Escape.
  useEffect(() => {
    if (!menuOpen) return
    const onPointer = (e: MouseEvent) => {
      if (!wrapperRef.current?.contains(e.target as Node)) setMenuOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false)
    document.addEventListener("mousedown", onPointer)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("mousedown", onPointer)
      document.removeEventListener("keydown", onKey)
    }
  }, [menuOpen])

  // Back to the panel (e.g. resized to a phone): no dropdown left open.
  useEffect(() => {
    if (!sortMenu) setMenuOpen(false)
  }, [sortMenu])

  return (
    <div className="max-sm:w-full">
      <div className="flex items-center justify-between py-3 gap-4">
        <div className="flex items-center gap-3 max-sm:w-full max-sm:justify-between">
          {/* Sort: dropdown on larger screens, side panel on phones */}
          <div ref={wrapperRef} className="relative">
            <button
              type="button"
              onClick={() => (sortMenu ? setMenuOpen((o) => !o) : onSortClick())}
              className={clsx(
                "flex items-center gap-2 px-4 py-2 rounded-lg border transition-colors duration-200",
                menuOpen ? "border-black bg-gray-50" : "border-line hover:bg-gray-50"
              )}
              aria-label={sortTitle ?? t("sort")}
              aria-haspopup={sortMenu ? "menu" : "dialog"}
              aria-expanded={sortMenu ? menuOpen : undefined}
            >
              <Icon.FunnelSimple size={18} weight="bold" />
              <span className="text-sm font-medium">
                {sortLabel && sortMenu ? sortLabel : t("sort")}
              </span>
              {sortMenu && (
                <Icon.CaretDown
                  size={14}
                  weight="bold"
                  className={clsx("transition-transform duration-200", menuOpen && "rotate-180")}
                />
              )}
            </button>
            {sortMenu && menuOpen && (
              <div
                role="menu"
                aria-label={sortTitle ?? t("sort")}
                // Choosing an option closes the menu.
                onClick={() => setMenuOpen(false)}
                className="absolute left-0 top-full z-30 mt-2 min-w-[240px] rounded-lg border border-line bg-white p-2 shadow-[0_8px_24px_rgba(0,0,0,0.12)]"
              >
                {sortMenu}
              </div>
            )}
          </div>

          {/* Filter Button */}
          <button
            type="button"
            onClick={onFilterClick}
            className={clsx(
              "flex items-center gap-2 px-4 py-2 rounded-lg border transition-colors duration-200",
              filterButtonClassName,
              activeFiltersCount > 0
                ? "border-black bg-black text-white hover:bg-gray-800"
                : "border-line hover:bg-gray-50"
            )}
            aria-label={t("filters")}
          >
            <Icon.SlidersHorizontal size={18} weight="bold" />
            <span className="text-sm font-medium">{t("filters")}</span>
            {activeFiltersCount > 0 && (
              <span className="ml-1 flex items-center justify-center w-5 h-5 text-xs font-semibold rounded-full bg-white text-black">
                {activeFiltersCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}

export default StickyFilterBar
