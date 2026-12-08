"use client"

import { Badge, Heading } from "@medusajs/ui"
import React from "react"

import { applyPromotions } from "@lib/data/cart"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import { Button } from "@modules/common/components/button"
import { useLocale, useTranslations } from "next-intl"
import * as Icon from "@phosphor-icons/react/dist/ssr"

type DiscountCodeProps = {
  cart: HttpTypes.StoreCart & {
    promotions: HttpTypes.StorePromotion[]
  }
}

const DiscountCode: React.FC<DiscountCodeProps> = ({ cart }) => {
  const t = useTranslations("Checkout.DiscountCode")
  const locale = useLocale()
  const [isOpen, setIsOpen] = React.useState(false)
  const [errorMessage, setErrorMessage] = React.useState("")
  const [isApplying, setIsApplying] = React.useState(false)
  const [isRemoving, setIsRemoving] = React.useState<string | null>(null)
  const [successMessage, setSuccessMessage] = React.useState("")
  const successTimeoutRef = React.useRef<NodeJS.Timeout | null>(null)

  const { promotions = [] } = cart

  const removePromotionCode = async (code: string) => {
    setIsRemoving(code)
    setErrorMessage("")

    try {
      const validPromotions = promotions.filter(
        (promotion) => promotion?.code !== code
      )

      await applyPromotions(
        validPromotions.filter((p) => p.code !== undefined).map((p) => p.code!)
      )

      setSuccessMessage(t("couponRemoved"))
      if (successTimeoutRef.current) {
        clearTimeout(successTimeoutRef.current)
      }
      successTimeoutRef.current = setTimeout(() => {
        setSuccessMessage("")
      }, 2000)
    } catch (e: any) {
      setErrorMessage(e.message)
    } finally {
      setIsRemoving(null)
    }
  }

  const addPromotionCode = async (formData: FormData) => {
    setErrorMessage("")
    setSuccessMessage("")

    const code = formData.get("code")?.toString().trim()
    if (!code) {
      setErrorMessage(t("enterCode"))
      return
    }

    setIsApplying(true)

    try {
      const input = document.getElementById(
        "promotion-input"
      ) as HTMLInputElement
      const codes = promotions
        .filter((p) => p.code !== undefined)
        .map((p) => p.code!)
      codes.push(code.toString())

      await applyPromotions(codes)

      setSuccessMessage(t("couponApplied"))
      if (input) {
        input.value = ""
      }

      if (successTimeoutRef.current) {
        clearTimeout(successTimeoutRef.current)
      }
      successTimeoutRef.current = setTimeout(() => {
        setSuccessMessage("")
        setIsOpen(false)
      }, 1500)
    } catch (e: any) {
      setErrorMessage(e.message)
    } finally {
      setIsApplying(false)
    }
  }

  React.useEffect(() => {
    return () => {
      if (successTimeoutRef.current) {
        clearTimeout(successTimeoutRef.current)
      }
    }
  }, [])

  return (
    <div className="w-full flex flex-col gap-y-6">
      {/* Toggle + form, one block */}
      <div className="flex flex-col gap-y-3">
        <button
          onClick={() => promotions.length === 0 && setIsOpen(!isOpen)}
          type="button"
          aria-expanded={isOpen}
          className={`flex w-full items-center gap-x-2.5 min-h-[48px] py-2 px-3.5 rounded-[6px] border bg-white text-left text-[14px] leading-[20px] transition-colors ${
            promotions.length > 0
              ? "border-[#e5e5e5] text-[#999] cursor-not-allowed"
              : isOpen
                ? "border-[#111] text-[#111]"
                : "border-[#ddd] text-[#111] hover:border-[#111]"
          }`}
          disabled={promotions.length > 0}
          title={promotions.length > 0 ? t("couponAlreadyApplied") : undefined}
          data-testid="add-discount-button"
        >
          <Icon.Tag size={18} weight="regular" className="shrink-0" />
          <span className="flex-1 min-w-0 !leading-[20px]">{t("addPromotionCodes")}</span>
          <Icon.CaretDown
            size={16}
            weight="bold"
            aria-hidden
            className={`shrink-0 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
          />
        </button>

        {isOpen && (
          <form action={(a) => addPromotionCode(a)} className="w-full flex flex-col gap-y-3">
            <div className="flex w-full gap-x-2">
              <input
                className="flex-1 min-w-0 h-[44px] px-3 rounded-[6px] border border-[#ccc] bg-white text-[15px] text-[#111] uppercase placeholder:normal-case placeholder:text-[#999] outline-none focus:border-[#111] disabled:opacity-60"
                id="promotion-input"
                name="code"
                type="text"
                placeholder={t("enterCode")}
                aria-label={t("enterCode")}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                autoFocus
                disabled={isApplying}
                data-testid="discount-input"
              />
              <Button
                type="submit"
                variant="secondary"
                isLoading={isApplying}
                data-testid="discount-apply-button"
                className="h-[44px] shrink-0 px-5"
              >
                {t("apply")}
              </Button>
            </div>

            {errorMessage && (
              <p role="alert" className="flex gap-2 items-start px-3 py-2.5 rounded-[6px] bg-red-50 text-[14px] font-medium text-red-600">
                <Icon.WarningCircle size={18} weight="fill" className="flex-shrink-0 mt-px" />
                {errorMessage}
              </p>
            )}
            {successMessage && (
              <p role="status" className="flex gap-2 items-start px-3 py-2.5 rounded-[6px] bg-green-50 text-[14px] font-medium text-green-700">
                <Icon.CheckCircle size={18} weight="fill" className="flex-shrink-0 mt-px" />
                {successMessage}
              </p>
            )}
          </form>
        )}
      </div>

      {/* Applied Promotions Section */}
      {promotions.length > 0 && (
        <div className="w-full flex flex-col gap-y-3 border-t border-ui-border-base pt-6">
          <Heading className="txt-medium">{t("promotionsApplied")}</Heading>

          <div className="flex flex-col gap-y-2">
            {promotions.map((promotion) => {
              return (
                <div
                  key={promotion?.id}
                  className="flex items-center justify-between w-full p-3 bg-gray-50 rounded-lg border border-ui-border-base hover:bg-gray-100 transition-colors"
                  data-testid="discount-row"
                >
                  <div className="flex gap-x-2 items-baseline flex-1 pr-2">
                    <Badge
                      color={promotion?.is_automatic ? "green" : "blue"}
                      size="small"
                      data-testid="discount-code"
                    >
                      {promotion?.code}
                    </Badge>
                    <span className="text-sm text-ui-fg-subtle">
                      {promotion?.application_method?.value !== undefined &&
                        promotion?.application_method.currency_code !==
                          undefined && (
                          <>
                            {promotion?.application_method.type === "percentage"
                              ? `${promotion?.application_method.value}%`
                              : convertToLocale({
                                  locale,
                                  amount: +promotion?.application_method.value,
                                  currency_code:
                                    promotion?.application_method.currency_code,
                                })}
                          </>
                        )}
                    </span>
                    {promotion?.is_automatic && (
                      <span className="text-xs px-2 py-1 bg-green-100 text-green-700 rounded">
                        Auto
                      </span>
                    )}
                  </div>

                  {/* Remove Button */}
                  {!promotion?.is_automatic && (
                    <button
                      onClick={() => {
                        if (!promotion?.code) {
                          return
                        }
                        removePromotionCode(promotion?.code)
                      }}
                      disabled={isRemoving === promotion?.code}
                      className="flex items-center justify-center h-8 w-8 text-ui-fg-muted hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      data-testid="remove-discount-button"
                      aria-label={t("removeDiscount")}
                    >
                      {isRemoving === promotion?.code ? (
                        <div className="w-4 h-4 border-2 border-red-600 border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <Icon.Trash size={16} weight="bold" />
                      )}
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

export default DiscountCode
