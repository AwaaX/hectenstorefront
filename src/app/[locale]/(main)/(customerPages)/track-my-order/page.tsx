import { Metadata } from "next"
import { getLocalizedMetadata } from "@lib/util/metadata"
import OrderTracking from "@modules/tracking/templates"

export async function generateMetadata(): Promise<Metadata> {
  return getLocalizedMetadata("Metadata.TrackOrder")
}

export default function TrackMyOrderPage() {
  return <OrderTracking />
}
