"use client"

import { useEffect, useRef, useState } from "react"
import { useParams, usePathname, useSearchParams } from "next/navigation"
import ReCAPTCHA from "react-google-recaptcha"

import { retrieveCustomer } from "../../../../lib/data/customer"
import { HttpTypes } from "@medusajs/types"
import { StarSolid } from "@medusajs/icons"
import { addProductReview } from "../../../../lib/data/products"
import { useTranslations } from "next-intl"
import { useRouter } from "@i18n/navigation"
import { extractCountryCode } from "@lib/util/locale"

type ProductReviewsFormProps = {
  productId: string
}

export default function ProductReviewsForm({
  productId,
}: ProductReviewsFormProps) {
  const t = useTranslations("Product.Reviews")
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const params = useParams()
  const formRef = useRef<HTMLDivElement>(null)

  const recaptchaRef = useRef<ReCAPTCHA>(null)
  const [customer, setCustomer] = useState<HttpTypes.StoreCustomer | null>(null)
  const [authChecked, setAuthChecked] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [title, setTitle] = useState("")
  const [content, setContent] = useState("")
  const [rating, setRating] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  const localeParam = params?.locale
  const locale =
    typeof localeParam === "string"
      ? localeParam
      : Array.isArray(localeParam)
      ? localeParam[0]
      : null
  const countryCode = locale ? extractCountryCode(locale) : null

  // Kept so a click made before the sign-in check finishes can wait for it
  // (otherwise a signed-in customer would be sent to the login page)
  const customerCheck = useRef<Promise<HttpTypes.StoreCustomer | null> | null>(null)

  useEffect(() => {
    customerCheck.current = retrieveCustomer().catch(() => null)
    customerCheck.current
      .then(setCustomer)
      .finally(() => setAuthChecked(true))
  }, [])

  useEffect(() => {
    if (!authChecked || !customer) {
      return
    }

    if (searchParams.get("write_review") !== "1") {
      return
    }

    setShowForm(true)

    const frame = window.requestAnimationFrame(() => {
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
    })

    const url = new URL(window.location.href)
    url.searchParams.delete("write_review")
    const cleanUrl = `${url.pathname}${url.search}${url.hash}`
    window.history.replaceState({}, "", cleanUrl)

    return () => window.cancelAnimationFrame(frame)
  }, [authChecked, customer, searchParams])

  const handleAddReviewClick = async () => {
    const current = authChecked ? customer : await customerCheck.current
    if (current) {
      setShowForm(true)
      return
    }

    const returnPath = `${pathname}?write_review=1`
    const loginPath = `/account?redirect_to=${encodeURIComponent(returnPath)}`

    router.push(loginPath)
  }

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError(null)
    setSuccess(false)

    if (!customer) {
      handleAddReviewClick()
      return
    }

    if (!content || !rating) {
      setError(t("requiredFields"))
      return
    }

    const recaptchaToken = recaptchaRef.current?.getValue()
    if (!recaptchaToken) {
      setError("Please verify reCAPTCHA")
      return
    }

    setIsLoading(true)
    addProductReview({
      title,
      content,
      rating,
      first_name: customer.first_name || "",
      last_name: customer.last_name || "",
      product_id: productId,
      recaptchaToken,
    })
      .then(() => {
        setSuccess(true)
        setTitle("")
        setContent("")
        setRating(0)
        recaptchaRef.current?.reset()
        setTimeout(() => {
          setShowForm(false)
          setSuccess(false)
        }, 2000)
      })
      .catch((err) => {
        setError(err?.message || t("submitError"))
        recaptchaRef.current?.reset()
      })
      .finally(() => {
        setIsLoading(false)
      })
  }

  // Hecten theme (as on hecten.com's review form): 15px semibold labels,
  // white fields with a light border and 4px radius, orange 4px buttons.
  const labelClass =
    "block mb-[5.6px] text-[15px] leading-[22.5px] font-semibold text-[#222]"
  const fieldClass =
    "w-full bg-white border border-[#d2d6dc] rounded-[4px] shadow-[0_1px_2px_0_rgba(0,0,0,0.05)] text-[15px] leading-[22.5px] text-black placeholder:text-[#999] outline-none focus:border-[#999] transition-colors"
  const primaryButtonClass =
    "inline-flex items-center justify-center rounded-[4px] bg-[#ff6f3c] text-white text-[15px] leading-[18px] font-semibold px-[21px] py-[12px] transition-opacity hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
  const required = (
    <span className="text-[#df0202] text-[15px] leading-[22.5px]"> *</span>
  )

  return (
    <div ref={formRef} id="write-review" className="mt-6">
      {!showForm && (
        <button
          type="button"
          onClick={handleAddReviewClick}
          className={primaryButtonClass}
        >
          {t("addReview")}
        </button>
      )}
      {showForm && customer && (
        <div className="flex flex-col">
          <h3 className="mb-4 text-[15px] leading-[20.25px] font-semibold text-[#111]">
            {t("addReview")}
          </h3>

          {error && (
            <div className="mb-4 px-4 py-3 border border-[#df0202] rounded-[4px] bg-[#df0202]/5">
              <p className="text-[#df0202] text-[14px] leading-[21px]">{error}</p>
            </div>
          )}

          {success && (
            <div className="mb-4 px-4 py-3 border border-[#2e7d32] rounded-[4px] bg-[#2e7d32]/5">
              <p className="text-[#2e7d32] text-[14px] leading-[21px]">
                {t("successDescription")}
              </p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-y-5">
            <div>
              <label htmlFor="review-rating" className={labelClass}>
                {t("rating")}
                {required}
              </label>
              <div id="review-rating" role="radiogroup" className="flex gap-x-[1px]">
                {Array.from({ length: 5 }).map((_, index) => (
                  <button
                    key={index}
                    type="button"
                    role="radio"
                    aria-checked={rating === index + 1}
                    aria-label={`${index + 1}/5`}
                    onClick={() => setRating(index + 1)}
                    className="w-6 h-6 flex items-center justify-center"
                  >
                    <StarSolid
                      className={
                        rating >= index + 1 ? "text-[#ff9a3c]" : "text-[#ccc]"
                      }
                      style={{ width: 24, height: 24 }}
                    />
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label htmlFor="review-title" className={labelClass}>
                {t("title")}
              </label>
              <input
                id="review-title"
                name="title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className={`${fieldClass} h-10 px-[10px]`}
              />
            </div>
            <div>
              <label htmlFor="review-content" className={labelClass}>
                {t("content")}
                {required}
              </label>
              <textarea
                id="review-content"
                name="content"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className={`${fieldClass} h-[150px] p-[11px] resize-y`}
              />
            </div>
            <div>
              <ReCAPTCHA
                ref={recaptchaRef}
                sitekey={process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY || ""}
              />
            </div>
            <div>
              <button
                type="submit"
                disabled={isLoading}
                aria-busy={isLoading}
                className={primaryButtonClass}
              >
                {t("submit")}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
