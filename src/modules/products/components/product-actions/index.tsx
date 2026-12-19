"use client"

import { useSelectedOptions } from "@modules/products/context/selected-options"
import {
  buildProductAnalyticsItem,
  getAnalyticsValue,
  trackEcommerceEvent,
} from "@lib/analytics"
import { addToCart } from "@lib/data/cart"
import { useIntersection } from "@lib/hooks/use-in-view"
import { useWishlist } from "@lib/context/wishlist-context"
import { HttpTypes } from "@medusajs/types"
import { clx } from "@medusajs/ui"
import OptionSelect from "@modules/products/components/product-actions/option-select"
import { isEqual } from "lodash"
import { useParams } from "next/navigation"
import { useEffect, useMemo, useRef, useState } from "react"
import * as Icon from "@phosphor-icons/react/dist/ssr"
import parse from "html-react-parser"
import { getDefaultProductVariant } from "@lib/util/product"
import {
  formatSizeString,
  sortGenderValues,
  sortSizeValues,
  getTranslatedGenderValue,
  getOptionLabel,
  optionValueFormatter,
} from "@lib/util/product-options"
import { useLocale, useTranslations } from "next-intl"
import { extractCountryCode } from "@lib/util/locale"
import { getProductPrice } from "@lib/util/get-product-price"
import { unavailableValues } from "@lib/util/swatches"

type ProductActionsProps = {
  product: HttpTypes.StoreProduct
  region: HttpTypes.StoreRegion
  disabled?: boolean
  /** Site wordmark, shown in the "Guarantees" block. */
  brandLogo?: string | null
  /** Review summary; the rating row only shows when there are reviews. */
  rating?: { average: number; count: number } | null
  /** Preselects this variant's options (?v_id= in the URL). */
  selectedVariantId?: string
}

/** Five stars filled to the average (e.g. 4.6 -> 92%), hecten.com orange. */
const StarRow = ({ average }: { average: number }) => {
  const stars = (weight: "fill" | "regular") =>
    Array.from({ length: 5 }, (_, i) => (
      <Icon.StarIcon key={i} size={17} weight={weight} className="shrink-0" />
    ))
  return (
    <span aria-hidden className="relative inline-flex text-[#ff6f3c]">
      <span className="flex opacity-40">{stars("regular")}</span>
      <span
        className="absolute inset-y-0 left-0 flex overflow-hidden"
        style={{ width: `${Math.max(0, Math.min(5, average)) * 20}%` }}
      >
        {stars("fill")}
      </span>
    </span>
  )
}

const optionsAsKeymap = (
  variantOptions: HttpTypes.StoreProductVariant["options"]
) => {
  return variantOptions?.reduce((acc: Record<string, string>, varopt: any) => {
    acc[varopt.option_id] = varopt.value
    return acc
  }, {})
}

export default function ProductActions({
  product,
  region,
  disabled,
  brandLogo,
  rating,
  selectedVariantId,
}: ProductActionsProps) {
  const t = useTranslations("Product.Actions")
  const tCard = useTranslations("Product.Card")
  const g = useTranslations("Product.Guarantees")
  const tPrice = useTranslations("Common.Price")
  const intlLocale = useLocale()
  const [options, setOptions] = useState<Record<string, string>>({})
  const [isAdding, setIsAdding] = useState(false)
  const [quantity, setQuantity] = useState(1) // State to manage the quantity
  const [showAlert, setShowAlert] = useState(false) // State to manage alert visibility
  // State to track if the user manually changed the gender
  const [isManualGenderSelection, setManualGenderSelection] = useState(false)

  const { isInWishlist, isPending, toggleWishlist } = useWishlist()
  const locale = useParams().locale as string
  const countryCode = extractCountryCode(locale)

  const variants = product.variants ?? []
  const productOptions = product.options || []

  // Filter out options with only one value and collect values to auto-select
  const { displayedOptions, autoSelectValues } = useMemo(() => {
    const optionsToDisplay: typeof productOptions = []
    const singleValueOptions: Record<string, string> = {}

    for (const option of productOptions) {
      const uniqueValues = Array.from(
        new Set(option.values?.map((v) => v.value) ?? [])
      )

      if (uniqueValues.length === 1) {
        singleValueOptions[option.id] = uniqueValues[0]
      } else {
        // Only display options with multiple values
        optionsToDisplay.push(option)
      }
    }

    return {
      displayedOptions: optionsToDisplay,
      autoSelectValues: singleValueOptions,
    }
  }, [productOptions])

  // initialize the option state: single-value options, and the variant in
  // the URL (?v_id=, e.g. from a colour picked on a product card)
  useEffect(() => {
    const optionObj: Record<string, string> = {}
    const linked = selectedVariantId
      ? variants.find((v) => v.id === selectedVariantId)
      : undefined

    for (const option of productOptions) {
      const fromUrl = linked?.options?.find((o) => o.option_id === option.id)?.value
      Object.assign(optionObj, {
        [option.id]: fromUrl ?? autoSelectValues[option.id] ?? undefined,
      })
    }

    setOptions(optionObj)
  }, [productOptions, autoSelectValues, selectedVariantId, variants])

  // let the gallery follow the chosen options (e.g. show the picked colour)
  const selectedOptions = useSelectedOptions()
  const publishOptions = selectedOptions?.setOptions
  useEffect(() => {
    publishOptions?.(options)
  }, [options, publishOptions])

  // ...and follow a choice made elsewhere (the sticky bar's variant panel)
  const sharedOptions = selectedOptions?.options
  useEffect(() => {
    if (!sharedOptions) return
    setOptions((prev) => {
      const next = { ...prev, ...sharedOptions } as Record<string, string>
      return isEqual(next, prev) ? prev : next
    })
  }, [sharedOptions])

  // ...and the quantity, for the sticky tabs' "Add to cart"
  const publishQuantity = selectedOptions?.setQuantity
  useEffect(() => {
    publishQuantity?.(quantity)
  }, [quantity, publishQuantity])

  // memoized record of the product's variants
  const variantRecord = useMemo(() => {
    const map: Record<string, Record<string, string>> = {}

    for (const variant of variants) {
      if (!variant?.options || !variant?.id) continue

      const temp: Record<string, string> = {}

      for (const option of variant?.options) {
        if (!option.option_id) {
          continue
        }

        temp[option.option_id] = option.value
      }
      map[variant?.id] = temp
    }
    return map
  }, [variants])

  // memoized function to check if the current options are a valid variant
  const variant = useMemo(() => {
    let variantId: string | undefined = undefined

    for (const key of Object.keys(variantRecord)) {
      if (isEqual(variantRecord[key], options)) {
        variantId = key
      }
    }

    // return variants[0]
    return variants.find((v) => v.id === variantId)
  }, [options, variantRecord, variants])

  // if product only has one variant, then select it
  useEffect(() => {
    if (variants.length === 1 && variants[0].id) {
      setOptions(variantRecord[variants[0].id])
    }
  }, [variants, variantRecord])

  // update the options when a variant is selected
  const updateOptions = (update: Record<string, string>) => {
    // setOptions({ ...options, ...update })
    setOptions((prevOptions) => {
      // Check if gender is being updated in the provided options
      if (selectedGenderId && update[selectedGenderId]) {
        setManualGenderSelection(true) // Mark as manually selected
      }
      return { ...prevOptions, ...update } // Update options
    })
  }

  // check if the selected variant is in stock
  const inStock = useMemo(() => {
    // If we don't manage inventory, we can always add to cart
    if (variant && !variant?.manage_inventory) {
      return true
    }

    // If we allow back orders on the variant, we can add to cart
    if (variant && variant?.allow_backorder) {
      return true
    }

    // If there is inventory available, we can add to cart
    if (variant?.inventory_quantity && variant?.inventory_quantity > 0) {
      return true
    }

    // Otherwise, we can't add to cart
    return false
  }, [variant])

  const actionsRef = useRef<HTMLDivElement>(null)

  const inView = useIntersection(actionsRef, "0px")

  // add the selected variant to the cart
  const handleAddToCart = async () => {
    if (!variant?.id || quantity <= 0) return null

    setIsAdding(true)

    try {
      await addToCart({
        variantId: variant.id,
        quantity,
        countryCode,
      })

      const gaItem = buildProductAnalyticsItem({
        product,
        quantity,
        variantId: variant.id,
      })

      trackEcommerceEvent("add_to_cart", {
        currency: region.currency_code?.toUpperCase(),
        value: getAnalyticsValue([gaItem]),
        items: [gaItem],
      })
    } finally {
      setIsAdding(false)
    }
  }

  // Memoize the selected gender option ID
  const selectedGenderId = useMemo(() => {
    const genderOption = displayedOptions.find(
      (option) => option.title.toLowerCase() === "gender"
    )
    return genderOption ? genderOption.id : null
  }, [displayedOptions])

  // Memoize the selected gender option ID
  const selectedSizeId = useMemo(() => {
    const sizeOption = displayedOptions.find(
      (option) => option.title.toLowerCase() === "size"
    )
    return sizeOption ? sizeOption.id : null
  }, [displayedOptions])

  // Memoize the selected gender based on the selectedGenderId
  const selectedGender = useMemo(() => {
    // Ensure selectedGenderId exists in the options object
    if (!selectedGenderId) return null

    // Retrieve the gender value(s) from the options state by selectedGenderId
    const genderValue = options[selectedGenderId]

    // If genderValue is a string (single value), wrap it in an array; otherwise return null
    return genderValue ? genderValue : null
  }, [selectedGenderId, options])

  // Memoize the available variants based on the selected gender ID
  const availableVariants = useMemo(() => {
    if (!selectedGenderId) {
      return []
    }

    return Object.values(variantRecord).filter(
      (variant) => variant[selectedGenderId] === selectedGender
    )
  }, [selectedGenderId, variantRecord, selectedGender])

  // Memoize the unique sizes from the available variants
  const uniqueSizes = useMemo(() => {
    if (!selectedSizeId) {
      return new Set<string>()
    }

    return new Set(
      availableVariants
        .map((variant) => variant[selectedSizeId])
        .filter((value): value is string => !!value)
    )
  }, [availableVariants, selectedSizeId])

  // Memoize the selected size based on the selectedSizeId
  const selectedSize = useMemo(() => {
    if (!selectedSizeId) return null
    return options[selectedSizeId] || null
  }, [selectedSizeId, options])

  // Update available genders when a size is selected
  const availableGenders = useMemo(() => {
    if (!selectedSizeId) {
      return []
    }

    return Object.values(variantRecord).filter(
      (variant) => variant[selectedSizeId] === selectedSize
    )
  }, [selectedSizeId, selectedSize, variantRecord])

  // Automatically select gender if only one valid option exists for the size
  useEffect(() => {
    if (
      selectedGenderId &&
      !isManualGenderSelection &&
      availableGenders.length === 1
    ) {
      const singleGender = availableGenders[0][selectedGenderId]
      if (singleGender && singleGender !== selectedGender) {
        updateOptions({ [selectedGenderId]: singleGender })
      }
    }
  }, [availableGenders, selectedGenderId, selectedGender])

  // Function to handle increasing the quantity
  const handleIncreaseQuantity = () => {
    if (variant) {
      // If inventory is managed and quantity is less than available inventory, increment
      if (variant?.manage_inventory) {
        if (quantity < (variant?.inventory_quantity ?? 0)) {
          setQuantity((prevQuantity) => prevQuantity + 1)
        }
      } else {
        // If inventory is not managed, allow unlimited increase
        setQuantity((prevQuantity) => prevQuantity + 1)
      }
    }
  }

  // Function to handle decreasing the quantity
  const handleDecreaseQuantity = () => {
    if (quantity > 1) {
      setQuantity((prevQuantity) => prevQuantity - 1) // Decrement only if greater than 1
    }
  }

  // Watch for quantity changes to show alert if it equals inventory_quantity
  useEffect(() => {
    if (variant && quantity === variant?.inventory_quantity) {
      setShowAlert(true) // Show alert when quantity equals inventory
    } else {
      setShowAlert(false) // Hide alert in other cases
    }
  }, [quantity, variant])

  const defaultVariant = getDefaultProductVariant(product)
  const wishlistVariantId = defaultVariant?.id

  const isWishlistSaved = isInWishlist(wishlistVariantId)
  const isWishlistLoading = isPending(wishlistVariantId)
  const wishlistLabel = !wishlistVariantId
    ? t("selectVariantToSave")
    : isWishlistSaved
    ? t("removeFromWishlist")
    : t("addToWishlist")

  const handleWishlistToggle = async () => {
    if (!wishlistVariantId || isWishlistLoading) {
      return
    }

    await toggleWishlist(wishlistVariantId, product.id)
  }

  const { cheapestPrice, highestPrice, variantPrice } = getProductPrice({
    product,
    variantId: variant?.id,
    locale: intlLocale,
  })
  const shownPrice = variant ? variantPrice : cheapestPrice
  // As on hecten.com: "Starting at" while no variant is chosen and the
  // variants are not all the same price
  const startingAt =
    !variant &&
    !!highestPrice &&
    !!cheapestPrice &&
    highestPrice.calculated_price_number > cheapestPrice.calculated_price_number

  // Image swatches (as on hecten.com) for an option whose every value has a
  // variant image, e.g. colours; other options keep text buttons.
  const swatchImagesFor = (option: HttpTypes.StoreProductOption) => {
    const map: Record<string, string> = {}
    for (const v of variants) {
      const value = v.options?.find((o) => o.option_id === option.id)?.value
      const image = v.thumbnail || v.images?.[0]?.url
      if (value && image && !map[value]) map[value] = image
    }
    const values = Array.from(new Set(option.values?.map((v) => v.value) ?? []))
    return values.length > 0 && values.every((value) => map[value]) ? map : undefined
  }

  // Backend swatches per option (colours, photos, labels, display mode)
  const resolvedSwatches = selectedOptions?.swatches ?? []
  const resolvedFor = (option: HttpTypes.StoreProductOption) =>
    resolvedSwatches.find((o) => o.option_id === option.id)

  const hasChosenOption = displayedOptions.some((o) => !!options[o.id])
  const clearOptions = () =>
    setOptions((prev) => {
      const next = { ...prev }
      for (const o of displayedOptions) next[o.id] = undefined as unknown as string
      return next
    })

  const setQuantityClamped = (value: number) => {
    const max = variant?.manage_inventory
      ? Math.max(variant?.inventory_quantity ?? 1, 1)
      : Infinity
    setQuantity(Math.min(Math.max(Math.floor(value) || 1, 1), max))
  }

  const guarantees = ["item1", "item2", "item3", "item4", "item5"] as const

  return (
    <>
      {/* Title, price, short description — sized as on hecten.com */}
      <div id="product-info">
        <h1
          className="!text-[32px] !leading-[48px] !font-semibold text-black mb-[5.6px] max-md:!text-[24px] max-md:!leading-[34px]"
          data-testid="product-title"
        >
          {product.title}
        </h1>
        {shownPrice && (
          <div className="text-[18px] leading-[27px] text-[#ff9a3c] mb-2">
            {startingAt && `${tPrice("from")} `}
            {shownPrice.price_type === "sale" && (
              <span className="line-through text-[#999] mr-2 text-[18px] leading-[27px]">
                {shownPrice.original_price}
              </span>
            )}
            <span
              className="text-[18px] leading-[27px]"
              data-testid="product-price"
              data-value={shownPrice.calculated_price_number}
            >
              {shownPrice.calculated_price}
            </span>
          </div>
        )}
        {product.subtitle && (
          <div className="text-[14px] leading-[21px] text-black mb-5 [&_p]:mb-3 [&_p:last-child]:mb-0 [&_ul]:ml-5 [&_ul]:list-disc">
            {parse(product.subtitle)}
          </div>
        )}
        {/* Rating, as on hecten.com; hidden until the product has reviews */}
        {rating && rating.count > 0 && (
          <div className="-mt-2 mb-5 flex items-center gap-x-[10px]">
            <span
              role="img"
              aria-label={tCard("rating", { rating: rating.average.toFixed(1) })}
              className="inline-flex"
            >
              <StarRow average={rating.average} />
            </span>
            <a
              href="#tab-reviews"
              onClick={(e) => {
                const el = document.getElementById("tab-reviews")
                if (!el) return
                e.preventDefault()
                window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 50, behavior: "smooth" })
              }}
              className="text-[13px] !leading-none text-[#333] hover:text-[#ff6f3c] duration-200"
            >
              ({tCard("reviews", { count: rating.count })})
            </a>
          </div>
        )}
      </div>

      <div ref={actionsRef}>
        {/* Options, e.g. colour swatches */}
        {variants.length > 1 && (
          <div className="flex flex-col gap-y-4">
            {displayedOptions.map((option) => {
              const sortedValues =
                option.title.toLowerCase() === "gender"
                  ? sortGenderValues(
                      Array.from(
                        new Set(option.values?.map((v) => v.value) ?? [])
                      )
                    )
                  : option.title.toLowerCase() === "size"
                  ? sortSizeValues(
                      Array.from(
                        new Set(option.values?.map((v) => v.value) ?? [])
                      )
                    )
                  : Array.from(new Set(option.values?.map((v) => v.value) ?? []))

              return (
                <OptionSelect
                  key={option.id}
                  option={option}
                  toShowValues={Array.from(uniqueSizes)}
                  current={options[option.id]}
                  updateOption={updateOptions}
                  title={getOptionLabel(option, t)}
                  displayValues={sortedValues}
                  swatchImages={swatchImagesFor(option)}
                  resolved={resolvedFor(option)}
                  unavailable={unavailableValues(product, option, options)}
                  placeholder={t("chooseBelow")}
                  formatValue={
                    option.title.toLowerCase() === "size"
                      ? optionValueFormatter(option, formatSizeString, {
                          preferFallback: true,
                        })
                      : option.title.toLowerCase() === "gender"
                      ? optionValueFormatter(option, (value) =>
                          getTranslatedGenderValue(value, t)
                        )
                      : undefined
                  }
                  data-testid="product-options"
                  disabled={!!disabled || isAdding}
                />
              )
            })}
          </div>
        )}
        {/* "Clear" link; its line is reserved so the button doesn't jump */}
        {variants.length > 1 && displayedOptions.length > 0 && (
          <div className="mt-[11px] mb-[19px] h-[15px]">
            {hasChosenOption && (
              <button
                type="button"
                onClick={clearOptions}
                className="text-[13px] leading-[15px] text-[#ff9a3c] underline decoration-[0.75px]"
              >
                {t("clearSelection")}
              </button>
            )}
          </div>
        )}

        {/* Quantity stepper + add to cart */}
        <div className="flex items-stretch h-[52px] gap-[6px]">
          <div className="flex shrink-0">
            <input
              type="number"
              min={1}
              value={quantity}
              onChange={(e) => setQuantityClamped(Number(e.target.value))}
              aria-label={t("quantity")}
              className="w-[50px] h-[52px] border border-[#e2e2e2] rounded-l-[4px] bg-white text-center text-[13.33px] outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            />
            <div className="flex flex-col w-[35px] -ml-px border border-[#e2e2e2] rounded-r-[4px] bg-white">
              <button
                type="button"
                onClick={handleIncreaseQuantity}
                aria-label="+"
                className="flex-1 flex items-center justify-center hover:bg-[#f5f5f5]"
              >
                <Icon.CaretUpIcon size={12} />
              </button>
              <button
                type="button"
                onClick={handleDecreaseQuantity}
                aria-label="-"
                className="flex-1 flex items-center justify-center hover:bg-[#f5f5f5]"
              >
                <Icon.CaretDownIcon size={12} />
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={handleAddToCart}
            disabled={!inStock || !variant || !!disabled || isAdding}
            aria-busy={isAdding}
            className={clx(
              "relative flex-1 rounded-[4px] bg-[#ff6f3c] text-white text-[18px] leading-[52px] font-semibold tracking-[-0.3px] px-[25px] transition-opacity hover:opacity-90",
              // While adding: full colour + spinner (not the faded disabled look)
              isAdding ? "cursor-progress" : "disabled:opacity-30 disabled:cursor-not-allowed"
            )}
            data-testid="add-product-button"
          >
            <span className={isAdding ? "invisible" : undefined}>
              {variant && !inStock ? t("outOfStock") : t("addToCart")}
            </span>
            {isAdding && (<span aria-hidden className="absolute inset-0 flex items-center justify-center"><span className="h-[20px] w-[20px] rounded-full border-2 border-white/40 border-t-white animate-spin" /></span>)}
          </button>
        </div>
        {showAlert && (
          <div className="bg-red text-white p-4 rounded-md mt-4">
            {t("inventoryAlert", {
              quantity: variant?.inventory_quantity ?? 0,
            })}
          </div>
        )}

        {/* Wishlist link */}
        <button
          type="button"
          onClick={handleWishlistToggle}
          aria-pressed={isWishlistSaved}
          disabled={!wishlistVariantId}
          className={clx(
            "mt-5 flex w-fit items-center gap-[7px] text-[13px] leading-[19.5px] font-semibold text-[#111] hover:opacity-70 transition-opacity",
            { "cursor-progress opacity-70": isWishlistLoading }
          )}
          data-testid="product-actions-wishlist-toggle"
        >
          <Icon.HeartIcon size={15} weight={isWishlistSaved ? "fill" : "regular"} className="shrink-0 text-[#ff6f3c]" />
          {/* Sized explicitly: a global rule sets 15px/26px on bare spans */}
          <span className="text-[13px] leading-[19.5px]">{wishlistLabel}</span>
        </button>

        {/* Guarantees */}
        <div className="mt-[27px]">
          {/* "Guarantees" with the wordmark on the line below, as on hecten.com */}
          <p className="mb-2 flex flex-col items-start text-[14px] leading-[21px] font-semibold text-[#111]">
            {g("title")}
            {brandLogo && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={brandLogo} alt="Hecten" width={91} height={13} className="h-[13px] w-auto" />
            )}
          </p>
          <ul>
            {guarantees.map((key) => (
              <li
                key={key}
                className="relative pl-[22px] mb-[3px] text-[13px] leading-[18.85px] text-[#111]"
              >
                <Icon.CheckCircleIcon size={14} className="absolute left-0 top-[2.5px]" />
                {g(key)}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </>
  )
}
