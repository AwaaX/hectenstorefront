"use client"

import { useEffect, useMemo, useState } from "react"
import { createPortal } from "react-dom"
import Image from "next/image"
import { useLocale, useTranslations } from "next-intl"
import { useParams } from "next/navigation"
import { HttpTypes } from "@medusajs/types"
import * as Icon from "@phosphor-icons/react/dist/ssr"
import { RxCross2 } from "react-icons/rx"

import { addToCart } from "@lib/data/cart"
import { extractCountryCode } from "@lib/util/locale"
import { getProductPrice } from "@lib/util/get-product-price"
import { getOptionLabel } from "@lib/util/product-options"
import { unavailableValues } from "@lib/util/swatches"
import { useSelectedOptions } from "@modules/products/context/selected-options"
import OptionSelect from "@modules/products/components/product-actions/option-select"

/** Value -> image, when every value of the option has a variant image. */
const swatchImagesFor = (
  product: HttpTypes.StoreProduct,
  option: HttpTypes.StoreProductOption
) => {
  const map: Record<string, string> = {}
  for (const v of product.variants ?? []) {
    const value = v.options?.find((o) => o.option_id === option.id)?.value
    const image = v.thumbnail || v.images?.[0]?.url
    if (value && image && !map[value]) map[value] = image
  }
  const values = Array.from(new Set(option.values?.map((v) => v.value) ?? []))
  return values.length > 0 && values.every((value) => map[value]) ? map : undefined
}

/**
 * Side panel opened by the sticky tab bar's "Add to cart", as on hecten.com:
 * product summary, the option swatches and quantity + add to cart. It reads
 * and writes the same selection as the main form (SelectedOptionsProvider),
 * so a colour picked here also shows in the gallery and the form.
 */
export default function VariantDrawer({
  product,
  rating,
  open,
  onClose,
}: {
  product: HttpTypes.StoreProduct
  rating?: { average: number; count: number } | null
  open: boolean
  onClose: () => void
}) {
  const t = useTranslations("Product.Actions")
  const tCard = useTranslations("Product.Card")
  const tPrice = useTranslations("Common.Price")
  const locale = useLocale()
  const countryCode = extractCountryCode(useParams().locale as string)
  const selected = useSelectedOptions()
  const options = selected?.options ?? {}
  const [quantity, setQuantity] = useState(selected?.quantity ?? 1)
  const [isAdding, setIsAdding] = useState(false)
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  // Options with more than one value (single-value ones are auto-selected)
  const shownOptions = useMemo(
    () =>
      (product.options ?? []).filter(
        (o) => new Set(o.values?.map((v) => v.value)).size > 1
      ),
    [product.options]
  )

  const variant = useMemo(
    () =>
      product.variants?.find((v) =>
        (v.options ?? []).every(
          (o) => !!o.option_id && options[o.option_id] === o.value
        )
      ),
    [product.variants, options]
  )

  const inStock =
    !!variant &&
    (!variant.manage_inventory ||
      !!variant.allow_backorder ||
      (variant.inventory_quantity ?? 0) > 0)

  const { cheapestPrice, highestPrice, variantPrice } = getProductPrice({
    product,
    variantId: variant?.id,
    locale,
  })
  const price = variantPrice ?? cheapestPrice
  const startingAt =
    !variantPrice &&
    !!highestPrice &&
    !!cheapestPrice &&
    highestPrice.calculated_price_number > cheapestPrice.calculated_price_number
  const image = variant?.thumbnail || variant?.images?.[0]?.url || product.thumbnail

  // Start from the main form's quantity each time the panel opens
  useEffect(() => {
    if (open) setQuantity(selected?.quantity ?? 1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  // Escape closes; the page doesn't scroll behind the panel
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose()
    document.addEventListener("keydown", onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.removeEventListener("keydown", onKey)
      // The side cart may have opened meanwhile (after adding): keep its lock
      if (!document.body.dataset.cartOpen) document.body.style.overflow = overflow
    }
  }, [open, onClose])

  const maxQuantity = variant?.manage_inventory && !variant.allow_backorder
    ? Math.max(variant.inventory_quantity ?? 1, 1)
    : Infinity
  const clamp = (n: number) => Math.min(Math.max(Math.floor(n) || 1, 1), maxQuantity)

  const handleAdd = async () => {
    if (!variant?.id) return
    setIsAdding(true)
    try {
      await addToCart({ variantId: variant.id, quantity, countryCode })
      onClose()
    } finally {
      setIsAdding(false)
    }
  }

  // Portal only after mount: the server has no document.body, and rendering
  // it on the first client pass would not match the server HTML.
  if (!mounted) return null

  return createPortal(
    <div
      className={`fixed inset-0 z-[120] font-[system-ui] ${open ? "" : "pointer-events-none"}`}
      aria-hidden={!open}
    >
      {/* Backdrop */}
      <div
        onClick={onClose}
        className={`absolute inset-0 bg-black/40 transition-opacity duration-300 ${open ? "opacity-100" : "opacity-0"}`}
      />

      {/* Panel */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={product.title}
        className={`absolute top-0 right-0 h-full w-full max-w-[490px] bg-white shadow-[-8px_0_30px_rgba(0,0,0,0.12)] overflow-y-auto transition-transform duration-300 ease-out ${
          open ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={t("close")}
          className="absolute top-3 right-3 flex h-10 w-10 items-center justify-center rounded-[6px] text-[#111] hover:bg-[#f5f5f5]"
        >
          <RxCross2 className="text-[22px]" />
        </button>

        <div className="px-7 py-8">
          {/* Summary */}
          <div className="flex gap-x-6 pr-10">
            <div className="relative shrink-0 w-[82px] h-[110px] bg-[#f0f0f0]">
              {image && (
                <Image src={image} alt="" fill sizes="82px" className="object-contain p-1" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-[15px] leading-[22px] text-[#111]">{product.title}</p>
              {price && (
                <p className="mt-1 text-[15px] leading-[22px] font-semibold text-[#111]">
                  {startingAt && `${tPrice("from")} `}
                  {price.calculated_price}
                </p>
              )}
              {rating && rating.count > 0 && (
                <span
                  role="img"
                  aria-label={tCard("rating", { rating: rating.average.toFixed(1) })}
                  className="relative mt-1 inline-flex text-[#ff6f3c]"
                >
                  <span aria-hidden className="flex opacity-40">
                    {Array.from({ length: 5 }, (_, i) => <Icon.StarIcon key={i} size={15} />)}
                  </span>
                  <span
                    aria-hidden
                    className="absolute inset-y-0 left-0 flex overflow-hidden"
                    style={{ width: `${Math.min(5, rating.average) * 20}%` }}
                  >
                    {Array.from({ length: 5 }, (_, i) => <Icon.StarIcon key={i} size={15} weight="fill" className="shrink-0" />)}
                  </span>
                </span>
              )}
            </div>
          </div>

          {/* Options */}
          {shownOptions.length > 0 && (
            <div className="mt-8 flex flex-col gap-y-5">
              {shownOptions.map((option) => (
                <OptionSelect
                  key={option.id}
                  option={option}
                  toShowValues={[]}
                  current={options[option.id] ?? ""}
                  updateOption={(update) =>
                    selected?.setOptions({ ...options, ...update })
                  }
                  title={getOptionLabel(option, t)}
                  swatchImages={swatchImagesFor(product, option)}
                  resolved={selected?.swatches.find((o) => o.option_id === option.id)}
                  unavailable={unavailableValues(product, option, options)}
                  placeholder={t("chooseBelow")}
                  disabled={isAdding}
                />
              ))}
            </div>
          )}

          {/* Quantity + add to cart (enabled once a variant is chosen) */}
          <div className="mt-8 flex items-stretch h-[52px] gap-[6px]">
            <div className="flex shrink-0">
              <input
                type="number"
                min={1}
                value={quantity}
                onChange={(e) => setQuantity(clamp(Number(e.target.value)))}
                aria-label={t("quantity")}
                className="w-[50px] h-[52px] border border-[#e2e2e2] rounded-l-[4px] bg-white text-center text-[13.33px] outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
              />
              <div className="flex flex-col w-[35px] -ml-px border border-[#e2e2e2] rounded-r-[4px] bg-white">
                <button type="button" onClick={() => setQuantity(clamp(quantity + 1))} aria-label="+" className="flex-1 flex items-center justify-center hover:bg-[#f5f5f5]">
                  <Icon.CaretUpIcon size={12} />
                </button>
                <button type="button" onClick={() => setQuantity(clamp(quantity - 1))} aria-label="-" className="flex-1 flex items-center justify-center hover:bg-[#f5f5f5]">
                  <Icon.CaretDownIcon size={12} />
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={handleAdd}
              disabled={!inStock || isAdding}
              aria-busy={isAdding}
              className={`relative flex-1 rounded-[4px] bg-[#ff6f3c] text-white text-[18px] leading-[52px] font-semibold tracking-[-0.3px] px-[25px] transition-opacity hover:opacity-90 ${
                isAdding ? "cursor-progress" : "disabled:opacity-30 disabled:cursor-not-allowed"
              }`}
            >
              <span className={isAdding ? "invisible" : undefined}>
                {variant && !inStock ? t("outOfStock") : t("addToCart")}
              </span>
              {isAdding && (<span aria-hidden className="absolute inset-0 flex items-center justify-center"><span className="h-[20px] w-[20px] rounded-full border-2 border-white/40 border-t-white animate-spin" /></span>)}
            </button>
          </div>
        </div>
      </aside>
    </div>,
    document.body
  )
}
