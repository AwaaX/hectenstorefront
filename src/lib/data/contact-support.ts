"use server"

import { sdk } from "@lib/config"

export type ContactSupportResult =
  | { success: true }
  | { success: false; error: string }

// Returns a result instead of throwing: errors thrown from server actions
// are replaced by a generic message in production builds.
export const contactSupport = async (input: {
  firstName?: string
  orderNumber: string
  reason?: string
  email: string
  message: string
  /** Storefront country (e.g. "fr"), shown as a flag in the team's email */
  countryCode?: string
  recaptchaToken: string
}): Promise<ContactSupportResult> => {
  try {
    await sdk.client.fetch(`/store/contact`, {
      method: "POST",
      body: input,
      cache: "no-store",
    })
    return { success: true }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to submit form",
    }
  }
}
