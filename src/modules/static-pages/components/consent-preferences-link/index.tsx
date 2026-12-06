"use client"

import { ReactNode } from "react"

declare global {
  interface Window {
    sendAdoptCommand?: (command: string) => void
  }
}

/**
 * "Change my personal data preferences" links in the legal pages: reopens the
 * GoAdopt cookie-consent panel, as on hecten.com. GoAdopt only loads outside
 * development (see app/layout.tsx), so in dev the click does nothing.
 */
export default function ConsentPreferencesLink({
  className,
  children,
}: {
  className?: string
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={() => window.sendAdoptCommand?.("open")}
      className={className}
    >
      {children}
    </button>
  )
}
