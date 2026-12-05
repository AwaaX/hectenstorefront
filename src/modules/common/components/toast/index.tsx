"use client"

import { ComponentProps, useEffect, useRef, useState, useSyncExternalStore } from "react"
import { createPortal } from "react-dom"
import {
  FaCheck,
  FaExclamation,
  FaHeart,
  FaHeartCrack,
  FaXmark,
} from "react-icons/fa6"

import LocalizedClientLink from "@modules/common/components/localized-client-link"

/**
 * Hecten toasts: a small notification stack, top right on desktop (sliding in
 * from the right), top of the screen on phones (sliding down).
 *
 *   toast.success("Saved", { description, icon: "heart", action: { label, href } })
 *   toast.info(...)   // dark card, for neutral news such as "Removed"
 *   toast.error(...)  // red card
 *
 * Render <Toaster /> once (the main layout does, via WishlistProvider).
 */

type Href = ComponentProps<typeof LocalizedClientLink>["href"]
type Kind = "success" | "info" | "error"
type Icon = "heart" | "heart-off" | "check" | "error"

export type ToastOptions = {
  description?: string
  icon?: Icon
  /** A link inside the toast, e.g. "View wishlist". */
  action?: { label: string; href: Href }
  /** ms; default 4500 */
  duration?: number
}

type ToastItem = ToastOptions & { id: number; kind: Kind; title: string }

const MAX_VISIBLE = 3
let items: ToastItem[] = []
let nextId = 1
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

const push = (kind: Kind, title: string, options: ToastOptions = {}) => {
  const id = nextId++
  items = [{ id, kind, title, ...options }, ...items].slice(0, MAX_VISIBLE)
  emit()
  return id
}

const dismiss = (id: number) => {
  items = items.filter((t) => t.id !== id)
  emit()
}

export const toast = {
  success: (title: string, options?: ToastOptions) => push("success", title, options),
  info: (title: string, options?: ToastOptions) => push("info", title, options),
  error: (title: string, options?: ToastOptions) => push("error", title, options),
  dismiss,
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
const getItems = () => items
const NO_ITEMS: ToastItem[] = []
const getServerItems = () => NO_ITEMS

const SURFACES: Record<Kind, string> = {
  success:
    "bg-[linear-gradient(135deg,#ff935f_0%,#ef7a4c_55%,#e2683a_100%)] text-white shadow-[0_14px_34px_-10px_rgba(239,122,76,0.65)]",
  info: "bg-[#1f1f1f] text-white shadow-[0_14px_34px_-12px_rgba(0,0,0,0.55)]",
  error:
    "bg-[linear-gradient(135deg,#ef5a5a_0%,#d93c3c_100%)] text-white shadow-[0_14px_34px_-10px_rgba(217,60,60,0.55)]",
}

const ICONS: Record<Icon, typeof FaHeart> = {
  heart: FaHeart,
  "heart-off": FaHeartCrack,
  check: FaCheck,
  error: FaExclamation,
}

const DEFAULT_ICON: Record<Kind, Icon> = {
  success: "check",
  info: "check",
  error: "error",
}

const EXIT_MS = 220

function ToastCard({ item, closeLabel }: { item: ToastItem; closeLabel: string }) {
  const duration = item.duration ?? 4500
  const [leaving, setLeaving] = useState(false)
  const [paused, setPaused] = useState(false)
  const remaining = useRef(duration)
  const startedAt = useRef(Date.now())

  const close = () => {
    setLeaving(true)
    window.setTimeout(() => dismiss(item.id), EXIT_MS)
  }

  // Auto-close, paused while hovered or focused
  useEffect(() => {
    if (paused || leaving) return
    startedAt.current = Date.now()
    const timer = window.setTimeout(close, remaining.current)
    return () => {
      window.clearTimeout(timer)
      remaining.current -= Date.now() - startedAt.current
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paused, leaving])

  const Icon = ICONS[item.icon ?? DEFAULT_ICON[item.kind]]

  return (
    <li
      role={item.kind === "error" ? "alert" : "status"}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className={`pointer-events-auto relative w-full overflow-hidden rounded-[6px] font-[system-ui] ${SURFACES[item.kind]} ${
        leaving
          ? "animate-[hecten-toast-out_220ms_ease-in_both]"
          : "animate-[hecten-toast-in-mobile_460ms_cubic-bezier(0.21,1.02,0.73,1)_both] sm:animate-[hecten-toast-in_460ms_cubic-bezier(0.21,1.02,0.73,1)_both]"
      } motion-reduce:animate-none`}
    >
      <div className="flex items-start gap-x-3 py-4 pl-4 pr-11">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/20 ring-1 ring-white/30">
          <Icon
            aria-hidden
            className="h-4 w-4 animate-[hecten-toast-pop_520ms_cubic-bezier(0.34,1.56,0.64,1)_120ms_both] motion-reduce:animate-none"
          />
        </span>
        <div className="min-w-0 pt-[2px]">
          <p className="text-[15px] font-bold leading-5">{item.title}</p>
          {item.description && (
            <p className="mt-1 text-[14px] leading-5 text-white/90">{item.description}</p>
          )}
          {item.action && (
            <LocalizedClientLink
              href={item.action.href}
              onClick={close}
              className="mt-2 inline-flex items-center gap-x-1 text-[14px] font-semibold underline decoration-white/60 underline-offset-[3px] hover:decoration-white"
            >
              {item.action.label}
              <span aria-hidden>→</span>
            </LocalizedClientLink>
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={close}
        aria-label={closeLabel}
        className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full text-white/80 transition-colors hover:bg-white/15 hover:text-white"
      >
        <FaXmark className="h-4 w-4" />
      </button>
      {/* Time left */}
      <span
        aria-hidden
        className="absolute bottom-0 left-0 h-[3px] w-full origin-left bg-white/45 motion-reduce:hidden"
        style={{
          animation: `hecten-toast-timer ${duration}ms linear forwards`,
          animationPlayState: paused || leaving ? "paused" : "running",
        }}
      />
    </li>
  )
}

export function Toaster({ closeLabel = "Close" }: { closeLabel?: string }) {
  const list = useSyncExternalStore(subscribe, getItems, getServerItems)
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  if (!mounted) return null

  return createPortal(
    <ol
      aria-live="polite"
      className="pointer-events-none fixed inset-x-3 top-3 z-[200] flex flex-col gap-y-2.5 sm:inset-x-auto sm:right-6 sm:top-6 sm:w-[380px]"
    >
      {list.map((item) => (
        <ToastCard key={item.id} item={item} closeLabel={closeLabel} />
      ))}
    </ol>,
    document.body
  )
}

export default Toaster
