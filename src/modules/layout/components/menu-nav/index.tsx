"use client"

import { Fragment, useState } from "react"
import { Transition } from "@headlessui/react"
import { MdKeyboardArrowDown } from "react-icons/md"
import type { StoreMenuItem } from "types/menu"
import { layoutOf, MenuColumn, MenuLink, toColumns } from "./menu-link"

// Hover: the header's orange (same as the .nav-underline accent) with a thin
// underline in that colour, as on hecten.com.
const linkClass =
  "inline-block py-[2.4px] text-[16px] leading-[24px] text-black transition-colors duration-200 hover:text-[#ff9a3c] hover:underline decoration-[#ff9a3c] decoration-1 underline-offset-[6px] focus-visible:text-[#ff9a3c]"
const headingClass =
  "block mb-1 py-[2.4px] text-[16px] leading-[24px] font-semibold text-[#111]"

/** Links of one column; a link's own children (depth 2) nest under it. */
function ColumnLinks({ links, onNavigate }: { links: StoreMenuItem[]; onNavigate: () => void }) {
  return (
    <ul>
      {links.map((link) => (
        <li key={link.id} className="mb-1">
          <MenuLink item={link} className={linkClass} onClick={onNavigate} />
          {link.children.length > 0 && (
            <ul className="pl-3">
              {link.children.map((sub) => (
                <li key={sub.id} className="mb-1">
                  <MenuLink item={sub} className={linkClass} onClick={onNavigate} />
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  )
}

function Column({ column, onNavigate }: { column: MenuColumn; onNavigate: () => void }) {
  return (
    <li className="w-[294px] px-[25px] py-[4.8px] border-l border-[#eee] last:border-r">
      {column.heading && (
        <MenuLink item={column.heading} className={headingClass} />
      )}
      <ColumnLinks links={column.links} onNavigate={onNavigate} />
    </li>
  )
}

/**
 * Desktop header navigation driven by the backend menu (GET /store/menus/:handle).
 * Same look as the previous category dropdown: top items in the category bar,
 * hover (or keyboard focus) opens the submenu.
 *
 * - layout "mega": full-width panel under the bar, one column per heading
 *   (links directly under the top item share an untitled column), with the
 *   page dimmed below;
 * - layout "dropdown": a compact panel under the item.
 */
export default function MenuNav({ items }: { items: StoreMenuItem[] }) {
  const [openId, setOpenId] = useState<string | null>(null)
  const close = () => setOpenId(null)

  return (
    <div className="h-full">
      <ul
        className="nav-menu w-full flex items-center justify-start gap-x-[18px] text-[16px] text-black h-full"
        onKeyDown={(e) => e.key === "Escape" && close()}
      >
        {items.map((item) => {
          const hasChildren = item.children.length > 0
          const layout = layoutOf(item)
          const open = openId === item.id
          return (
            // A mega panel is positioned against the full-width category bar
            // (nearest positioned ancestor), so its <li> must not be relative.
            <li
              key={item.id}
              className={`h-full ${layout === "dropdown" ? "relative" : ""}`}
              onMouseEnter={() => hasChildren && setOpenId(item.id)}
              onMouseLeave={close}
              // Keyboard focus only. A link focused by a mouse click keeps focus
              // after the (client-side) navigation, and the browser re-focuses it
              // when the tab regains focus; opening on that would pop the menu
              // open every time the visitor comes back to the tab.
              onFocus={(e) => {
                if (hasChildren && (e.target as HTMLElement).matches(":focus-visible")) {
                  setOpenId(item.id)
                }
              }}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) close()
              }}
            >
              <MenuLink
                item={item}
                className="flex items-center h-full gap-x-[6px] whitespace-nowrap"
                onClick={close}
                {...(hasChildren ? { "aria-haspopup": true, "aria-expanded": open } : {})}
              >
                <span className="nav-underline text-[16px]">{item.label}</span>
                {hasChildren && (
                  <MdKeyboardArrowDown
                    aria-hidden
                    className={`text-[14px] transition-transform duration-300 ${
                      open ? "rotate-180" : ""
                    }`}
                  />
                )}
              </MenuLink>

              {hasChildren && (
                <Transition
                  show={open}
                  as={Fragment}
                  enter="transition-opacity duration-200"
                  enterFrom="opacity-0"
                  enterTo="opacity-100"
                  leave="transition-opacity duration-150"
                  leaveFrom="opacity-100"
                  leaveTo="opacity-0"
                >
                  {layout === "mega" ? (
                    <div className="absolute top-full left-0 right-0 z-10 bg-white border-t border-[#eee]">
                      {/* Dims the page below the panel; ignores the pointer so
                          moving onto it still closes the menu */}
                      <div
                        aria-hidden
                        className="absolute top-full left-0 right-0 h-screen bg-black/70 pointer-events-none"
                      />
                      <ul className="flex justify-center py-10">
                        {toColumns(item.children).map((column, i) => (
                          <Column key={column.heading?.id ?? `col-${i}`} column={column} onNavigate={close} />
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <div className="absolute top-full left-0 z-10 min-w-[260px] bg-white border-t border-[#eee] shadow-[0_8px_20px_0_rgba(0,0,0,0.08)] px-[25px] py-5">
                      {toColumns(item.children).map((column, i) => (
                        <div key={column.heading?.id ?? `col-${i}`} className="mb-2 last:mb-0">
                          {column.heading && (
                            <MenuLink item={column.heading} className={headingClass} />
                          )}
                          <ColumnLinks links={column.links} onNavigate={close} />
                        </div>
                      ))}
                    </div>
                  )}
                </Transition>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
