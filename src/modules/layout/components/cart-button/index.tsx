import { getLocale } from "next-intl/server"
import { retrieveCart } from "@lib/data/cart"
import { listCartShippingMethods } from "@lib/data/fulfillment"
import { getRegion } from "@lib/data/regions"
import { extractCountryCode } from "@lib/util/locale"
import CartDropdown from "../cart-dropdown"

export default async function CartButton() {
  const [cart, locale] = await Promise.all([
    retrieveCart().catch(() => null),
    getLocale(),
  ])

  const shippingOptions = cart?.id
    ? await listCartShippingMethods(cart.id).catch(() => null)
    : null

  // Currency of the shop being viewed, for the empty header total (0,00 kr in
  // Sweden) before a cart exists; a cart brings its own currency.
  const region = cart?.currency_code
    ? null
    : await getRegion(extractCountryCode(locale)).catch(() => null)

  return (
    <CartDropdown
      cart={cart as any}
      shippingOptions={shippingOptions ?? []}
      currencyCode={cart?.currency_code ?? region?.currency_code ?? "eur"}
    />
  )
}
