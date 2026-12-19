"use client"

import { ReactNode, useEffect, useRef, useState } from "react"

/**
 * Scroll-in animation, as hecten.com does with AOS: the content starts
 * shifted and transparent and slides into place once it enters the viewport
 * (once). `fade-left` comes in from the right, `fade-right` from the left,
 * `fade-up` from below. Skipped for users who prefer reduced motion.
 */
type Animation = "fade-left" | "fade-right" | "fade-up"

const OFFSET: Record<Animation, string> = {
  "fade-left": "translate3d(100px,0,0)",
  "fade-right": "translate3d(-100px,0,0)",
  "fade-up": "translate3d(0,100px,0)",
}

export default function Reveal({
  animation,
  duration = 400,
  className,
  children,
}: {
  animation: Animation
  /** ms; hecten.com uses 550 for the cards, 400 for their buttons */
  duration?: number
  className?: string
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [shown, setShown] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (
      typeof IntersectionObserver === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setShown(true)
      return
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShown(true)
          observer.disconnect()
        }
      },
      // Start a little before the element is fully in view, like AOS's offset
      { rootMargin: "0px 0px -60px 0px" }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    // The observed wrapper never moves: observing the shifted element itself
    // failed when the shift pushed it outside a clipping parent (overflow
    // hidden), e.g. the women card's button, which then never appeared.
    <div ref={ref} className={className}>
      <div
        className={className ? "h-full" : undefined}
        style={{
          opacity: shown ? 1 : 0,
          transform: shown ? "none" : OFFSET[animation],
          transition: `opacity ${duration}ms ease, transform ${duration}ms ease`,
          willChange: shown ? undefined : "opacity, transform",
        }}
      >
        {children}
      </div>
    </div>
  )
}
