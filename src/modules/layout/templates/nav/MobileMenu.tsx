"use client"

import { useState, useEffect, Fragment } from "react"
import { Popover, Transition } from "@headlessui/react"
import { HttpTypes } from "@medusajs/types"
import { RxCross2 } from "react-icons/rx"
import { HiBars3 } from "react-icons/hi2"
import { MdKeyboardArrowDown } from "react-icons/md"
import {
  FaFacebookF,
  FaInstagram,
  FaRegEnvelope,
  FaRegUser,
  FaPhone,
  FaTruckFast,
  FaHeadset,
} from "react-icons/fa6"
import { useTranslations } from "next-intl"
import type { StoreMenuItem } from "types/menu"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { MenuLink } from "@modules/layout/components/menu-nav/menu-link"
import { RegionSelector } from "@modules/common/components/swh/selectors"

const SOCIALS = [
  { name: "Facebook", href: "https://www.facebook.com/hecten", Icon: FaFacebookF },
  { name: "Instagram", href: "https://www.instagram.com/hecten.international/", Icon: FaInstagram },
]

// Indentation per level: top items, then headings / sub-links, then their links
const ROW = [
  "pl-5 pr-3 py-[14px] text-[16px] font-semibold text-[#111]",
  "pl-9 pr-3 py-3 text-[15px] font-medium text-[#333]",
  "pl-[52px] pr-3 py-[10px] text-[15px] text-[#494949]",
]

/**
 * One menu item and, when it has children, a toggle that reveals them one
 * level deeper (indented, with a guide line), as hecten.com's mobile menu
 * nests "Toiletry bags > Who is it for? > Men". Headings have no link, so
 * their whole row toggles.
 */
const MenuNode = ({
  item,
  depth,
  onNavigate,
}: {
  item: StoreMenuItem
  depth: number
  onNavigate: () => void
}) => {
  const [open, setOpen] = useState(false)
  const hasChildren = item.children.length > 0
  const isLink = item.type === "category" && !!item.category?.handle_path.length
  const row = ROW[Math.min(depth, ROW.length - 1)]

  const chevron = (
    <MdKeyboardArrowDown
      aria-hidden
      className={`text-[20px] text-[#666] transition-transform duration-300 ${open ? "rotate-180" : ""}`}
    />
  )

  return (
    <li className={depth === 0 ? "border-b border-[#f0f0f0]" : ""}>
      <div className="flex items-center">
        {isLink || !hasChildren ? (
          <MenuLink
            item={item}
            onClick={onNavigate}
            className={`flex-1 block hover:text-[#ef7a4c] transition-colors ${row}`}
          />
        ) : (
          // A heading: the label itself opens its links
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            className={`flex-1 flex items-center justify-between text-left hover:text-[#ef7a4c] transition-colors ${row}`}
          >
            {item.label}
            {chevron}
          </button>
        )}
        {isLink && hasChildren && (
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-label={item.label}
            className="shrink-0 mr-2 flex h-10 w-10 items-center justify-center rounded-[6px] hover:bg-[#f5f5f5]"
          >
            {chevron}
          </button>
        )}
      </div>
      {hasChildren && (
        // Height animates via grid rows (0fr -> 1fr)
        <div
          className={`grid transition-[grid-template-rows] duration-300 ease-out ${
            open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
          }`}
        >
          <ul
            className={`overflow-hidden ${depth === 0 ? "bg-[#fafafa]" : ""} ${
              depth >= 1 ? "relative before:absolute before:left-[38px] before:top-1 before:bottom-2 before:w-px before:bg-[#e5e5e5]" : ""
            }`}
            {...(!open ? { inert: true } : {})}
          >
            {item.children.map((child) => (
              <MenuNode key={child.id} item={child} depth={depth + 1} onNavigate={onNavigate} />
            ))}
          </ul>
        </div>
      )}
    </li>
  )
}

const sectionTitle = "mb-3 text-[13px] font-semibold uppercase tracking-[0.6px] text-[#111]"
const extraLink =
  "flex items-center gap-x-3 py-2 text-[15px] text-[#494949] hover:text-[#ef7a4c] transition-colors"

/**
 * Mobile menu drawer, as on hecten.com: the backend menu with its full
 * hierarchy, then "You & Hecten" links, opening hours and contact, social
 * networks and the country selector.
 */
const MobileMenu = ({
  menu = null,
  regions = [],
}: {
  /** Items of the backend "main-header" menu; null shows no menu links. */
  menu?: StoreMenuItem[] | null
  regions?: HttpTypes.StoreRegion[]
}) => {
  const t = useTranslations("NavBar.Main.MobileMenu")
  const footer = useTranslations("Footer.Legal")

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
      if (event.key === "Escape") closeMenu()
    }
    window.addEventListener("keydown", handleEsc)
    return () => window.removeEventListener("keydown", handleEsc)
  }, [])

  const email = t("email")
  const phone = t("phone")

  return (
    <div className={`relative ${menuOpen ? "z-[100]" : "z-10"}`}>
      <div
        onClick={closeMenu}
        className={`fixed inset-0 z-[100] h-[100dvh] w-screen bg-black/50 transition-opacity duration-300 ${
          menuOpen ? "opacity-100" : "hidden opacity-0 pointer-events-none"
        }`}
      />
      <Popover className="h-full">
        <Popover.Button
          onClick={openMenu}
          aria-label={t("open")}
          className="flex items-center gap-x-2 py-2 hover:text-hoverGray text-black duration-300 ease-in-out cursor-pointer lg:hidden"
        >
          <HiBars3 className="text-[26px]" />
          <span className="text-[10px] font-semibold uppercase tracking-[0.3px]">
            {t("menu")}
          </span>
        </Popover.Button>

        <Transition
          show={menuOpen}
          as={Fragment}
          enter="transition ease-out duration-300"
          enterFrom="-translate-x-full"
          enterTo="translate-x-0"
          leave="transition ease-in duration-200"
          leaveFrom="translate-x-0"
          leaveTo="-translate-x-full"
        >
          <Popover.Panel
            static
            className="fixed top-0 left-0 z-[110] w-[88vw] max-w-[400px] h-[100dvh] bg-white flex flex-col font-[system-ui] shadow-[4px_0_24px_rgba(0,0,0,0.12)]"
          >
            {/* Header */}
            <div className="flex items-center justify-between pl-5 pr-3 h-[60px] border-b border-[#f0f0f0] shrink-0">
              <p className="text-[17px] font-semibold text-[#111]">{t("menu")}</p>
              <button
                onClick={closeMenu}
                className="flex h-10 w-10 items-center justify-center rounded-[6px] text-[#111] hover:bg-[#f5f5f5] transition-colors"
                aria-label={t("close")}
              >
                <RxCross2 className="text-[22px]" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto no-scrollbar">
              {/* Menu tree */}
              {menu?.length ? (
                <nav aria-label={t("menu")}>
                  <ul>
                    {menu.map((item) => (
                      <MenuNode key={item.id} item={item} depth={0} onNavigate={closeMenu} />
                    ))}
                  </ul>
                </nav>
              ) : null}

              <div className="flex flex-col gap-y-7 px-5 py-7 bg-[#f8f8f8]">
                {/* You & Hecten */}
                <section>
                  <p className={sectionTitle}>{t("youAndHecten")}</p>
                  <ul>
                    <li>
                      <LocalizedClientLink href="/account" onClick={closeMenu} className={extraLink}>
                        <FaRegUser aria-hidden className="w-4 text-[#111]" />
                        {t("myAccount")}
                      </LocalizedClientLink>
                    </li>
                    <li>
                      <LocalizedClientLink href="/track-my-order" onClick={closeMenu} className={extraLink}>
                        <FaTruckFast aria-hidden className="w-4 text-[#111]" />
                        {t("trackOrder")}
                      </LocalizedClientLink>
                    </li>
                    <li>
                      <LocalizedClientLink href="/customer-service" onClick={closeMenu} className={extraLink}>
                        <FaHeadset aria-hidden className="w-4 text-[#111]" />
                        {t("customerService")}
                      </LocalizedClientLink>
                    </li>
                  </ul>
                </section>

                {/* Opening hours and contact */}
                <section>
                  <p className={sectionTitle}>{t("hoursTitle")}</p>
                  <p className="text-[15px] leading-[22px] text-[#494949]">
                    {t("hoursDays")}
                    <br />
                    {t("hoursTime")}
                  </p>
                  <ul className="mt-2">
                    {phone && (
                      <li>
                        <a href={`tel:${t("phoneHref")}`} className={extraLink}>
                          <FaPhone aria-hidden className="w-4 text-[#111]" />
                          {phone}
                        </a>
                      </li>
                    )}
                    <li>
                      <a href={`mailto:${email}`} className={`${extraLink} break-all`}>
                        <FaRegEnvelope aria-hidden className="w-4 shrink-0 text-[#111]" />
                        {email}
                      </a>
                    </li>
                  </ul>
                </section>

                {/* Social networks */}
                <section>
                  <p className={sectionTitle}>{t("socialTitle")}</p>
                  <ul className="flex gap-x-3">
                    {SOCIALS.map(({ name, href, Icon }) => (
                      <li key={name}>
                        <a
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={name}
                          className="flex h-10 w-10 items-center justify-center rounded-[6px] border border-[#ddd] bg-white text-[#111] hover:border-[#ef7a4c] hover:text-[#ef7a4c] transition-colors"
                        >
                          <Icon aria-hidden className="text-[16px]" />
                        </a>
                      </li>
                    ))}
                  </ul>
                </section>

                {/* Country */}
                {regions.length > 0 && (
                  <section aria-label={footer("changeCountry")}>
                    <div className="[&_select]:h-[44px] [&_select]:w-full [&_select]:rounded-[6px] [&_select]:border [&_select]:border-[#ddd] [&_select]:bg-white [&_select]:px-3 [&_select]:text-[15px] [&>div]:w-full [&>div>div]:flex-1 [&>div>div]:w-full">
                      <RegionSelector regions={regions} variant="native" />
                    </div>
                  </section>
                )}
              </div>
            </div>
          </Popover.Panel>
        </Transition>
      </Popover>
    </div>
  )
}

export default MobileMenu
