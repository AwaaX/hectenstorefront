"use client"

import { addWishlistItem, removeWishlistItem } from "@lib/data/wishlist"
import { getWishlistItemIdMap } from "@lib/util/wishlist"
import {
  addGuestWishlistEntry,
  GUEST_WISHLIST_CHANGED_EVENT,
  readGuestWishlist,
  removeGuestWishlistEntry,
} from "@lib/util/guest-wishlist"
import { getWishlistSession } from "@lib/data/wishlist-session"
import { Toaster, toast } from "@modules/common/components/toast"
import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react"
import { StoreWishlist } from "types/global"

type WishlistContextValue = {
  addToWishlist: (variantId: string, productId?: string) => Promise<boolean>
  hasCustomer: boolean
  isInWishlist: (variantId?: string | null) => boolean
  isPending: (variantId?: string | null) => boolean
  removeFromWishlist: (
    variantId: string,
    productId?: string
  ) => Promise<boolean>
  toggleWishlist: (variantId: string, productId?: string) => Promise<boolean>
  wishlistCount: number
}

type WishlistProviderProps = {
  children: React.ReactNode
  initialHasCustomer: boolean
  initialWishlist: StoreWishlist | null
}

const WishlistContext = createContext<WishlistContextValue | null>(null)

export const WishlistProvider = ({
  children,
  initialHasCustomer,
  initialWishlist,
}: WishlistProviderProps) => {
  const t = useTranslations("Wishlist.Toast")
  const pathname = usePathname()
  // Starts from the layout's server check, but layouts persist across client
  // navigations: after signing in, the provider may still hold "guest".
  const [hasCustomer, setHasCustomer] = useState(initialHasCustomer)
  const [wishlistItemIdsByVariantId, setWishlistItemIdsByVariantId] = useState(
    () => getWishlistItemIdMap(initialWishlist)
  )
  const [pendingVariantIds, setPendingVariantIds] = useState<Set<string>>(
    () => new Set()
  )
  const [guestVariantIds, setGuestVariantIds] = useState<Set<string>>(
    () => new Set()
  )

  useEffect(() => {
    setHasCustomer(initialHasCustomer)
    setWishlistItemIdsByVariantId(getWishlistItemIdMap(initialWishlist))
    setPendingVariantIds(new Set())
  }, [initialHasCustomer, initialWishlist])

  /** Re-checks the session; switches to the account wishlist if signed in. */
  const refreshSession = useCallback(async () => {
    try {
      const session = await getWishlistSession()
      if (session.hasCustomer) {
        setHasCustomer(true)
        setWishlistItemIdsByVariantId(getWishlistItemIdMap(session.wishlist))
      }
      return session.hasCustomer
    } catch {
      return false
    }
  }, [])

  // While we think this is a guest, re-check on every page change (cheap: no
  // backend call when there is no auth cookie).
  useEffect(() => {
    if (!hasCustomer) {
      refreshSession()
    }
  }, [pathname, hasCustomer, refreshSession])

  useEffect(() => {
    if (hasCustomer) {
      return
    }

    const syncGuestWishlist = () => {
      setGuestVariantIds(
        new Set(readGuestWishlist().map((entry) => entry.variantId))
      )
    }

    syncGuestWishlist()

    window.addEventListener(GUEST_WISHLIST_CHANGED_EVENT, syncGuestWishlist)

    return () => {
      window.removeEventListener(
        GUEST_WISHLIST_CHANGED_EVENT,
        syncGuestWishlist
      )
    }
  }, [hasCustomer])

  const syncWishlist = (wishlist: StoreWishlist | null) => {
    setWishlistItemIdsByVariantId(getWishlistItemIdMap(wishlist))
  }

  const addToGuestWishlist = (variantId: string, productId?: string) => {
    if (!productId || guestVariantIds.has(variantId)) {
      return false
    }

    addGuestWishlistEntry({ productId, variantId })
    setGuestVariantIds((current) => new Set(current).add(variantId))

    toast.success(t("guestSavedTitle"), {
      description: t("guestSavedDescription"),
      icon: "heart",
      action: { label: t("createAccount"), href: "/account" },
    })

    return true
  }

  const removeFromGuestWishlist = (variantId: string) => {
    if (!guestVariantIds.has(variantId)) {
      return false
    }

    removeGuestWishlistEntry(variantId)
    setGuestVariantIds((current) => {
      const next = new Set(current)
      next.delete(variantId)
      return next
    })

    toast.info(t("guestRemovedTitle"), {
      description: t("guestRemovedDescription"),
      icon: "heart-off",
    })

    return true
  }

  const addToWishlist = async (variantId: string, productId?: string) => {
    if (!hasCustomer && !(await refreshSession())) {
      return addToGuestWishlist(variantId, productId)
    }

    if (
      wishlistItemIdsByVariantId.has(variantId) ||
      pendingVariantIds.has(variantId)
    ) {
      return false
    }

    setPendingVariantIds((current) => {
      const next = new Set(current)
      next.add(variantId)
      return next
    })

    try {
      const wishlist = await addWishlistItem(variantId)

      syncWishlist(wishlist)

      toast.success(t("savedTitle"), {
        description: t("savedDescription"),
        icon: "heart",
        action: { label: t("viewWishlist"), href: "/account/wishlist" },
      })

      return true
    } catch (error) {
      toast.error(t("errorTitle"), {
        description:
          error instanceof Error ? error.message : t("errorDescription"),
      })

      return false
    } finally {
      setPendingVariantIds((current) => {
        const next = new Set(current)
        next.delete(variantId)
        return next
      })
    }
  }

  const removeFromWishlist = async (variantId: string, productId?: string) => {
    if (!hasCustomer) {
      return removeFromGuestWishlist(variantId)
    }

    const itemId = wishlistItemIdsByVariantId.get(variantId)

    if (!itemId || pendingVariantIds.has(variantId)) {
      return false
    }

    setPendingVariantIds((current) => {
      const next = new Set(current)
      next.add(variantId)
      return next
    })

    try {
      const wishlist = await removeWishlistItem(itemId)

      syncWishlist(wishlist)

      toast.info(t("removedTitle"), {
        description: t("removedDescription"),
        icon: "heart-off",
      })

      return true
    } catch (error) {
      toast.error(t("errorTitle"), {
        description:
          error instanceof Error ? error.message : t("errorDescription"),
      })

      return false
    } finally {
      setPendingVariantIds((current) => {
        const next = new Set(current)
        next.delete(variantId)
        return next
      })
    }
  }

  const toggleWishlist = async (variantId: string, productId?: string) => {
    const isSaved = hasCustomer
      ? wishlistItemIdsByVariantId.has(variantId)
      : guestVariantIds.has(variantId)

    if (isSaved) {
      return removeFromWishlist(variantId, productId)
    }

    return addToWishlist(variantId, productId)
  }

  return (
    <WishlistContext.Provider
      value={{
        addToWishlist,
        hasCustomer,
        isInWishlist: (variantId) =>
          Boolean(
            variantId &&
              (hasCustomer
                ? wishlistItemIdsByVariantId.has(variantId)
                : guestVariantIds.has(variantId))
          ),
        isPending: (variantId) =>
          Boolean(variantId && pendingVariantIds.has(variantId)),
        removeFromWishlist,
        toggleWishlist,
        wishlistCount: hasCustomer
          ? wishlistItemIdsByVariantId.size
          : guestVariantIds.size,
      }}
    >
      {children}
      <Toaster closeLabel={t("close")} />
    </WishlistContext.Provider>
  )
}

export const useWishlist = () => {
  const context = useContext(WishlistContext)

  if (!context) {
    throw new Error("useWishlist must be used within a WishlistProvider")
  }

  return context
}
