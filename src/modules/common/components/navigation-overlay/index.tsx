"use client"

import { createPortal } from "react-dom"

/**
 * While a navigation runs (a filter applied, filters cleared): the page blurs
 * slightly and an orange bar runs across the top, as in the country switcher
 * (same `country-switch-*` animations from styles.scss).
 */
export default function NavigationOverlay({
  active,
  label = "Loading",
}: {
  active: boolean
  label?: string
}) {
  if (!active || typeof document === "undefined") return null
  return createPortal(
    <>
      <div
        aria-hidden
        className="country-switch-overlay fixed inset-0 z-[1999] bg-white/30 backdrop-blur-[3px] cursor-progress"
      />
      <div
        role="progressbar"
        aria-label={label}
        className="fixed top-0 inset-x-0 z-[2000] h-[5px] overflow-hidden bg-[#ff9a3c]/25"
      >
        <div className="country-switch-progress absolute inset-y-0 left-0 w-2/5 bg-[#ff6f3c] shadow-[0_0_10px_2px_rgba(255,111,60,0.6)]" />
      </div>
    </>,
    document.body
  )
}
