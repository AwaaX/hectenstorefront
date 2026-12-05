"use server"

import { StoreWishlist } from "types/global"
import { retrieveCustomer } from "./customer"
import { retrieveWishlist } from "./wishlist"

/**
 * Who the wishlist belongs to right now, for the client-side WishlistProvider.
 * The main layout passes the same thing as props, but layouts persist across
 * client navigations, so after signing in the provider can still hold the
 * signed-out value. The provider re-checks with this before treating anyone
 * as a guest.
 */
export const getWishlistSession = async (): Promise<{
  hasCustomer: boolean
  wishlist: StoreWishlist | null
}> => {
  const customer = await retrieveCustomer()
  if (!customer) {
    return { hasCustomer: false, wishlist: null }
  }
  return { hasCustomer: true, wishlist: await retrieveWishlist() }
}
