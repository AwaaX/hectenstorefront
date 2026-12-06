import { retrieveCart } from "@lib/data/cart"
import { retrieveCustomer } from "@lib/data/customer"
import { buildCartEcommercePayload } from "@lib/analytics"
import AnalyticsEvent from "@modules/analytics/components/event"
import CheckoutStepper from "@modules/checkout/components/checkout-stepper"
import PaymentWrapper from "@modules/checkout/components/payment-wrapper"
import CheckoutForm from "@modules/checkout/templates/checkout-form"
import CheckoutSummary from "@modules/checkout/templates/checkout-summary"
import { Metadata } from "next"
import { redirect } from "@i18n/navigation"
import { getTranslations } from "next-intl/server"
import { getLocalizedMetadata } from "@lib/util/metadata"
import { getSiteUrl } from "@lib/util/env"
import {
  buildBreadcrumbJsonLd,
  buildWebPageJsonLd,
} from "@lib/util/jsonld-utils"
import JsonLd from "@modules/common/components/json-ld"

// Like hecten.com's checkout: not indexed, links still followed.
export async function generateMetadata(): Promise<Metadata> {
  return {
    ...(await getLocalizedMetadata("Metadata.Checkout")),
    robots: { index: false, follow: true },
  }
}

async function generateCheckoutJsonLd(locale: string) {
  const baseUrl = getSiteUrl()
  const [t, home] = await Promise.all([
    getTranslations("Metadata.Checkout"),
    getTranslations("Metadata.Home"),
  ])
  const homeUrl = `${baseUrl}/${locale}`
  const url = `${homeUrl}/checkout` // same path in every locale
  const name = t("title")

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        ...buildWebPageJsonLd(baseUrl, url, name, t("description"), locale),
        "@type": "CheckoutPage",
        breadcrumb: { "@id": `${url}#breadcrumb` },
      },
      buildBreadcrumbJsonLd(`${url}#breadcrumb`, [
        { name: home("title"), url: homeUrl },
        { name: name.replace(/\s+-\s+Hecten$/, ""), url },
      ]),
    ],
  }
}

export default async function Checkout(props: {
  params: Promise<{ locale: string }>
}) {
  const { locale } = await props.params
  const cart = await retrieveCart()

  // Nothing to check out (no cart, or an empty one): show the cart page,
  // which says the cart is empty, instead of a 404.
  if (!cart?.items?.length) {
    return redirect({ href: "/cart", locale })
  }

  const customer = await retrieveCustomer()
  const checkoutAnalyticsPayload = buildCartEcommercePayload(cart)

  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 py-6 small:py-10">
      <JsonLd id="checkout-jsonld" data={await generateCheckoutJsonLd(locale)} />
      <AnalyticsEvent
        eventName="begin_checkout"
        ecommerce={checkoutAnalyticsPayload}
        storageKey={`analytics-begin-checkout-${cart.id}`}
      />

      <CheckoutStepper cart={cart} />

      <div className="grid grid-cols-1 items-start gap-6 small:grid-cols-[minmax(0,1fr)_400px] small:gap-8">
        <div className="min-w-0">
          <PaymentWrapper cart={cart}>
            <CheckoutForm cart={cart} customer={customer} />
          </PaymentWrapper>
        </div>

        {/* On phones the summary comes first, collapsed into a bar */}
        <div className="order-first small:sticky small:top-6 small:order-none">
          <CheckoutSummary cart={cart} />
        </div>
      </div>
    </div>
  )
}
