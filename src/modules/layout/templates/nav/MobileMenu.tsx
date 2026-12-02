"use client"

import { useState, useEffect, Fragment } from "react"
import { Popover, Transition } from "@headlessui/react"
import { RxCross2 } from "react-icons/rx"
import { HiBars3 } from "react-icons/hi2"
import { FaRegStar, FaRegUser } from "react-icons/fa"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { IoChevronDown, IoChevronUp } from "react-icons/io5"
import { useTranslations } from "next-intl"
import type { StoreMenuItem } from "types/menu"
import { MenuLink, toColumns } from "@modules/layout/components/menu-nav/menu-link"

/**
 * Mobile version of the backend menu: each top item is a row (link + chevron
 * when it has a submenu); opening it shows its headings as small labels with
 * their links, then any links that sit directly under it.
 */
const MobileMenuTree = ({
  items,
  onNavigate,
}: {
  items: StoreMenuItem[]
  onNavigate: () => void
}) => {
  const [open, setOpen] = useState<Set<string>>(new Set())
  const toggle = (id: string) =>
    setOpen((s) => {
      const n = new Set(s)
      n.has(id) ? n.delete(id) : n.add(id)
      return n
    })

  return (
    <>
      {items.map((item) => {
        const expanded = open.has(item.id)
        return (
          <li key={item.id} className="border-b border-gray-100">
            <div className="w-full py-4 px-4 md:px-6 flex items-center justify-between hover:bg-gray-50 transition-colors duration-200">
              <MenuLink
                item={item}
                onClick={onNavigate}
                className="flex-1 text-left text-lg font-medium"
              />
              {item.children.length > 0 && (
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    toggle(item.id)
                  }}
                  className="flex-shrink-0 p-1 hover:bg-gray-200 rounded transition-colors duration-200"
                  aria-label={`${expanded ? "Collapse" : "Expand"} ${item.label}`}
                  aria-expanded={expanded}
                >
                  {expanded ? <IoChevronUp /> : <IoChevronDown />}
                </button>
              )}
            </div>
            {expanded && (
              <div className="bg-gray-50 border-t border-gray-100">
                {toColumns(item.children).map((column, i) => (
                  <div key={column.heading?.id ?? `col-${i}`}>
                    {column.heading && (
                      <MenuLink
                        item={column.heading}
                        className="block px-6 pt-4 pb-1 text-[13px] font-semibold uppercase tracking-[0.3px] text-gray-500"
                      />
                    )}
                    <ul>
                      {column.links.flatMap((link) => [link, ...link.children]).map((link) => (
                        <li
                          key={link.id}
                          className="border-b border-gray-100 last:border-b-0"
                        >
                          <MenuLink
                            item={link}
                            onClick={onNavigate}
                            className="block w-full py-3 px-6 hover:bg-gray-100 text-gray-600 hover:text-gray-900 transition-colors duration-200 font-medium"
                          />
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </li>
        )
      })}
    </>
  )
}

const MobileMenu = ({
  menu = null,
}: {
  /** Items of the backend "main-header" menu; null shows no menu links. */
  menu?: StoreMenuItem[] | null
}) => {
  const iconMenu = useTranslations("NavBar.Main.IconMenu")
  const mobileMenu = useTranslations("NavBar.Main.MobileMenu")

  const [menuOpen, setMenuOpen] = useState(false)
  const openMenu = () => setMenuOpen(true)
  const closeMenu = () => setMenuOpen(false)

  // Disable scroll on body when menu is open
  useEffect(() => {
    if (!menuOpen) return
    document.body.style.overflow = "hidden"
    return () => {
      document.body.style.overflow = ""
    }
  }, [menuOpen])

  // Close menu on escape key press
  useEffect(() => {
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeMenu()
      }
    }
    window.addEventListener("keydown", handleEsc)
    return () => {
      window.removeEventListener("keydown", handleEsc)
    }
  }, [])

  return (
    <div className={`relative ${menuOpen ? "z-[100]" : "z-10"}`}>
      <div
        onClick={closeMenu}
        className={`fixed inset-0 z-[100] h-[100dvh] w-screen bg-black/50 text-ui-fg-base transition-opacity duration-300 ${
          menuOpen ? "opacity-100" : "hidden opacity-0 pointer-events-none"
        }`}
      ></div>
      <Popover className="h-full">
        <Popover.Button
          onClick={openMenu}
          aria-label="Open menu"
          className="flex items-center gap-x-2 py-2 hover:text-hoverGray text-black duration-300 ease-in-out cursor-pointer lg:hidden"
        >
          <HiBars3 className="text-[26px]" />
          <span className="text-[10px] font-semibold uppercase tracking-[0.3px]">
            {mobileMenu("menu")}
          </span>
        </Popover.Button>

        <Transition
          show={menuOpen}
          as={Fragment}
          enter="transition ease-out duration-300"
          enterFrom="opacity-0 -translate-x-full"
          enterTo="opacity-100 translate-x-0"
          leave="transition ease-in duration-300"
          leaveFrom="opacity-100 translate-x-0"
          leaveTo="opacity-0 -translate-x-full"
        >
          <Popover.Panel
            static
            className="fixed top-0 left-0 z-[110] w-screen h-[100dvh] bg-white flex flex-col"
          >
            {/* Header with Back Button */}
            <div className="flex items-center justify-between px-4 md:px-6 py-4 border-b border-gray-100 bg-gray-50">
              <h3 className="text-lg font-semibold text-gray-900">
                {mobileMenu("menu")}
              </h3>
              <button
                onClick={closeMenu}
                className="flex items-center gap-2 text-gray-600 hover:text-gray-900 transition-colors duration-200"
                aria-label="Close menu"
              >
                <RxCross2 className="text-2xl" />
              </button>
            </div>

            {/* Menu Content */}
            <div className="flex-1 overflow-y-auto no-scrollbar">
              <ul className="w-full text-[16px] text-gray-900 p-0">
                {menu?.length ? (
                  <MobileMenuTree items={menu} onNavigate={closeMenu} />
                ) : null}
              </ul>
            </div>

            {/* Bottom Actions */}
            <div className="border-t border-gray-100 bg-gray-50">
              <LocalizedClientLink
                href="/account/wishlist"
                onClick={closeMenu}
                className="flex items-center gap-3 px-4 md:px-6 py-4 hover:bg-gray-100 transition-colors duration-200 border-b border-gray-100"
              >
                <FaRegStar className="text-xl text-gray-600" />
                <h3 className="font-medium text-gray-900">
                  {iconMenu("Wishlist")}
                </h3>
              </LocalizedClientLink>
              <LocalizedClientLink
                href="/account"
                onClick={closeMenu}
                className="flex items-center gap-3 px-4 md:px-6 py-4 hover:bg-gray-100 transition-colors duration-200"
              >
                <FaRegUser className="text-xl text-gray-600" />
                <h3 className="font-medium text-gray-900">
                  {iconMenu("Account")}
                </h3>
              </LocalizedClientLink>
            </div>
          </Popover.Panel>
        </Transition>
      </Popover>
    </div>
  )
}

export default MobileMenu
