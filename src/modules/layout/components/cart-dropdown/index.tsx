"use client"

import {
  Popover,
  PopoverButton,
  PopoverPanel,
  Transition,
} from "@headlessui/react"
import { convertToLocale } from "@lib/util/money"
import { updateLineItem, setShippingMethod, applyPromotions } from "@lib/data/cart"
import { HttpTypes } from "@medusajs/types"
import DeleteButton from "@modules/common/components/delete-button"
import EmptyCartIcon from "@modules/common/icons/empty-cart"
import LineItemOptions from "@modules/common/components/line-item-options"
import LineItemPrice from "@modules/common/components/line-item-price"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { useLocale, useTranslations } from "next-intl"
import { useRouter } from "next/navigation"
import { usePathname } from "@i18n/routing"
import { Fragment, useEffect, useRef, useState, useTransition } from "react"
import Image from "next/image"
import * as Icon from "@phosphor-icons/react/dist/ssr"
import { getCheckoutStep } from "@modules/cart/templates/summary"
import { CartIcon } from "@modules/common/icons/header-icons"
import { RxCross2 } from "react-icons/rx"
import { buttonVariants } from "@modules/common/components/button"

const CartDropdown = ({
  cart: cartState,
  shippingOptions = [],
  currencyCode = "eur",
}: {
  cart?: (HttpTypes.StoreCart & { promotions?: HttpTypes.StorePromotion[] }) | null
  shippingOptions?: HttpTypes.StoreCartShippingOption[]
  /** The cart's currency, or the current region's while there is no cart */
  currencyCode?: string
}) => {
  const [updatingItemId, setUpdatingItemId] = useState<string | null>(null)
  const [isRefreshing, startRefreshTransition] = useTransition()
  const [activeTab, setActiveTab] = useState<string | undefined>("")
  const handleActiveTab = (tab: string) => {
    setActiveTab(tab)
  }
  const [cartDropdownOpen, setCartDropdownOpen] = useState(false)
  const [couponCode, setCouponCode] = useState("")
  const [isApplyingCoupon, setIsApplyingCoupon] = useState(false)
  const [couponError, setCouponError] = useState<string | null>(null)
  const [couponSuccess, setCouponSuccess] = useState(false)
  const couponTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const [selectedShippingOption, setSelectedShippingOption] = useState<string | null>(
    cartState?.shipping_methods?.at(-1)?.shipping_option_id || null
  )
  const [isSettingShipping, setIsSettingShipping] = useState(false)
  const [isRemovingPromo, setIsRemovingPromo] = useState<string | null>(null)
  const main = useTranslations("NavBar.Main.IconMenu")
  const t = useTranslations("Cart.Dropdown")
  const locale = useLocale()
  const router = useRouter()

  const open = () => setCartDropdownOpen(true)
  const close = () => setCartDropdownOpen(false)
  const isUpdatingCart = updatingItemId !== null || isRefreshing

  const totalItems =
    cartState?.items?.reduce((acc, item) => {
      return acc + item.quantity
    }, 0) || 0

  const step = cartState ? getCheckoutStep(cartState) : "address"
  const taxTotal = cartState?.tax_total ?? 0
  const total = cartState?.total ?? 0
  // Header amount: the items including tax and discounts, without shipping
  // (`subtotal` is before tax, so it changed with the country's VAT rate)
  const headerTotal = cartState?.item_total ?? total
  const itemRef = useRef<number>(totalItems || 0)

  const changeQuantity = async (lineId: string, quantity: number) => {
    if (quantity < 1 || isUpdatingCart) {
      return
    }

    setUpdatingItemId(lineId)

    try {
      await updateLineItem({ lineId, quantity })
      startRefreshTransition(() => {
        router.refresh()
      })
    } finally {
      setUpdatingItemId(null)
    }
  }

  const applyCoupon = async () => {
    setCouponError(null)
    setCouponSuccess(false)

    if (!couponCode.trim()) {
      setCouponError(t("couponCodeRequired"))
      return
    }

    setIsApplyingCoupon(true)

    try {
      const existingCodes = (cartState?.promotions ?? [])
        .filter((p) => p.code !== undefined)
        .map((p) => p.code!)
      existingCodes.push(couponCode.trim())

      await applyPromotions(existingCodes)

      setCouponSuccess(true)
      setCouponCode("")
      startRefreshTransition(() => {
        router.refresh()
      })

      if (couponTimeoutRef.current) {
        clearTimeout(couponTimeoutRef.current)
      }
      couponTimeoutRef.current = setTimeout(() => {
        setCouponSuccess(false)
        setActiveTab("")
      }, 1500)
    } catch (error: any) {
      setCouponError(error?.message || t("couponError") || "Failed to apply coupon")
    } finally {
      setIsApplyingCoupon(false)
    }
  }

  const handleShippingChange = async (optionId: string) => {
    if (!cartState?.id || isSettingShipping) return
    setSelectedShippingOption(optionId)
    setIsSettingShipping(true)
    try {
      await setShippingMethod({ cartId: cartState.id, shippingMethodId: optionId })
      startRefreshTransition(() => {
        router.refresh()
      })
    } finally {
      setIsSettingShipping(false)
    }
  }

  const handleRemovePromotion = async (code: string) => {
    if (!cartState?.promotions) return
    setIsRemovingPromo(code)
    try {
      const remaining = cartState.promotions
        .filter((p) => p.code !== code && p.code !== undefined)
        .map((p) => p.code!)
      await applyPromotions(remaining)
      startRefreshTransition(() => {
        router.refresh()
      })
    } finally {
      setIsRemovingPromo(null)
    }
  }

  const timedOpen = () => {
    open()
  }

  const pathname = usePathname()

  // Open cart drawer only when items are added (not on remove/clear/logout)
  useEffect(() => {
    const previousTotal = itemRef.current
    const itemsAdded = totalItems > previousTotal

    // The drawer is a fixed overlay: open it where the visitor is, without
    // scrolling the page back to the top
    if (itemsAdded && !pathname.includes("/cart")) {
      timedOpen()
    }

    itemRef.current = totalItems
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, totalItems])

  // disable scroll on body when modal is open
  useEffect(() => {
    if (!cartDropdownOpen) return
    document.body.style.overflow = "hidden"
    // Lets other overlays (e.g. the product variant panel) see the cart is
    // open, so they don't unlock the page scroll behind it when they close
    document.body.dataset.cartOpen = "true"
    return () => {
      document.body.style.overflow = ""
      delete document.body.dataset.cartOpen
    }
  }, [cartDropdownOpen])

  useEffect(() => {
    const currentMethodId = cartState?.shipping_methods?.at(-1)?.shipping_option_id || null
    setSelectedShippingOption(currentMethodId)
  }, [cartState?.shipping_methods])

  // cleanup coupon timeout on unmount
  useEffect(() => {
    return () => {
      if (couponTimeoutRef.current) {
        clearTimeout(couponTimeoutRef.current)
      }
    }
  }, [])

  // on escape key press, close modal
  useEffect(() => {
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        close()
      }
    }
    window.addEventListener("keydown", handleEsc)

    // cleanup
    return () => {
      window.removeEventListener("keydown", handleEsc)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className={`h-full relative ${cartDropdownOpen ? "z-[100]" : "z-10"}`}>
      <div
        onClick={() => setCartDropdownOpen(false)}
        className={`fixed inset-0 z-[100] h-[100dvh] w-screen bg-black/50 text-ui-fg-base transition-opacity duration-300 ${
          cartDropdownOpen
            ? "opacity-100"
            : "hidden opacity-0 pointer-events-none"
        }`}
      ></div>
      <Popover className="relative h-full">
        <PopoverButton
          onClick={() => setCartDropdownOpen(true)}
          aria-label={`${main("Cart")}, ${totalItems} items`}
          className="h-full flex items-center outline-none"
        >
          <div className="flex items-center gap-x-2 text-black hover:text-hoverGray duration-300 ease-in-out lg:h-[55px] lg:px-[15px] lg:border lg:border-[#eee] lg:rounded-[2px] lg:text-[#ff6f3c] lg:hover:text-[#ff6f3c] lg:hover:border-[#ddd]">
            <span className="max-lg:hidden text-[14px] whitespace-nowrap">
              {convertToLocale({
                locale,
                amount: headerTotal,
                currency_code: cartState?.currency_code ?? currencyCode,
              })}
            </span>
            {/* Badge sits in the flow, tucked under the icon's right edge */}
            <span className="relative top-1 flex items-start">
              <CartIcon className="shrink-0" />
              <span className="shrink-0 -ml-px -mr-[5px] mt-2 w-[20px] h-[20px] rounded-full bg-[#444] lg:bg-[#eee] border border-[#444] text-[#ff6f3c] lg:text-[#111] text-[8px] leading-[18px] font-[system-ui] text-center">
                {totalItems}
              </span>
            </span>
          </div>
        </PopoverButton>
        <Transition
          show={cartDropdownOpen}
          as={Fragment}
          enter="transition ease-out duration-300"
          enterFrom="opacity-0 translate-x-full"
          enterTo="opacity-100 translate-x-0"
          leave="transition ease-in duration-300"
          leaveFrom="opacity-100 translate-x-0"
          leaveTo="opacity-0 translate-x-full"
        >
          <PopoverPanel
            static
            className="bg-white w-screen md:w-[450px] h-[100dvh] top-0 right-0 fixed flex flex-col z-[110]"
            data-testid="nav-cart-dropdown"
          >
            {isUpdatingCart && (
              <div className="absolute inset-0 bg-white/50 z-10 flex items-center justify-center cursor-wait">
                <div className="w-8 h-8 border-2 border-black border-t-transparent rounded-full animate-spin" />
              </div>
            )}
            <div className="heading px-6 py-5 flex items-center justify-between relative border-b border-[#eee] font-[system-ui]">
              <h3 className="text-[20px] leading-[28px] font-semibold text-black">
                {t("shoppingBasket")}
              </h3>
              <button
                onClick={() => setCartDropdownOpen(false)}
                className="flex items-center gap-2 text-black hover:text-[#666] transition-colors duration-200"
                aria-label="Close cart"
              >
                <RxCross2 className="text-2xl" />
              </button>
            </div>
            {cartState && cartState.items?.length ? (
              <>
                <div className="overflow-y-scroll px-6 flex flex-col divide-y divide-[#eee] no-scrollbar flex-1 font-[system-ui]">
                  {cartState.items
                    .sort((a, b) => {
                      return (a.created_at ?? "") > (b.created_at ?? "")
                        ? -1
                        : 1
                    })
                    .map((item) => (
                      // <div
                      //   className="grid grid-cols-[122px_1fr] gap-x-4"
                      //   key={item.id}
                      //   data-testid="cart-item"
                      // >
                      //   <LocalizedClientLink
                      //     href={`/products/${item.product_handle}`}
                      //     className="w-24"
                      //   >
                      //     <Thumbnail
                      //       thumbnail={item.thumbnail}
                      //       images={item.variant?.product?.images}
                      //       size="square"
                      //     />
                      //   </LocalizedClientLink>
                      //   <div className="flex flex-col justify-between flex-1">
                      //     <div className="flex flex-col flex-1">
                      //       <div className="flex items-start justify-between">
                      //         <div className="flex flex-col overflow-ellipsis whitespace-nowrap mr-4 w-[180px]">
                      //           <h3 className="text-base-regular overflow-hidden text-ellipsis">
                      //             <LocalizedClientLink
                      //               href={`/products/${item.product_handle}`}
                      //               data-testid="product-link"
                      //             >
                      //               {item.title}
                      //             </LocalizedClientLink>
                      //           </h3>
                      //           <LineItemOptions
                      //             variant={item.variant}
                      //             data-testid="cart-item-variant"
                      //             data-value={item.variant}
                      //           />
                      //           <span
                      //             data-testid="cart-item-quantity"
                      //             data-value={item.quantity}
                      //           >
                      //             {t("quantity")}: {item.quantity}
                      //           </span>
                      //         </div>
                      //         <div className="flex justify-end">
                      //           <LineItemPrice
                      //             item={item}
                      //             style="tight"
                      //             currencyCode={cartState.currency_code}
                      //           />
                      //         </div>
                      //       </div>
                      //     </div>
                      //     <DeleteButton
                      //       id={item.id}
                      //       className="mt-1"
                      //       data-testid="cart-item-remove-button"
                      //     >
                      //       {t("remove")}
                      //     </DeleteButton>
                      //   </div>
                      // </div>

                      <div
                        className="flex items-start gap-x-4 py-5"
                        key={item.id}
                        data-testid="cart-item"
                      >
                        <DeleteButton
                          id={item.id}
                          className="shrink-0 mt-[2px]"
                          data-testid="cart-item-remove-button"
                        />
                        <div className="flex flex-col items-start justify-start flex-1 min-w-0">
                          {/* Title and variant on one line, e.g. "Bag - Black" */}
                          <h3 className="text-[15px] leading-[22px] font-normal text-black">
                            <LocalizedClientLink
                              href={{
                                pathname: "/products/[handle]",
                                params: { handle: item.product_handle ?? "" },
                              }}
                              data-testid="product-link"
                              className="hover:underline"
                            >
                              {item.product_title}
                            </LocalizedClientLink>
                            {item.variant?.title && (
                              <span
                                data-testid="cart-item-variant"
                                className="text-black"
                              >
                                {" - "}
                                {item.variant.title}
                              </span>
                            )}
                          </h3>
                          <div className="mt-[6px] [&_*]:!text-black [&_span]:!text-[15px] [&_span]:!font-semibold">
                            <LineItemPrice
                              currencyCode={cartState.currency_code}
                              item={item}
                              style="tight"
                            />
                          </div>
                          <div className="flex items-center gap-3 mt-3">
                            <div className="flex items-center h-[34px] border border-[#ddd] rounded-[6px] bg-white">
                              <button
                                type="button"
                                className="flex h-full w-9 items-center justify-center disabled:cursor-not-allowed disabled:opacity-40"
                                onClick={() =>
                                  changeQuantity(item.id, item.quantity - 1)
                                }
                                disabled={isUpdatingCart || item.quantity <= 1}
                                aria-label={t("decreaseQuantity")}
                              >
                                <Icon.MinusIcon size={16} />
                              </button>
                              <span
                                className="min-w-6 text-center text-[15px]"
                                data-testid="cart-item-quantity"
                                data-value={item.quantity}
                              >
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                className="flex h-full w-9 items-center justify-center disabled:cursor-not-allowed disabled:opacity-40"
                                onClick={() =>
                                  changeQuantity(item.id, item.quantity + 1)
                                }
                                disabled={isUpdatingCart}
                                aria-label={t("increaseQuantity")}
                              >
                                <Icon.PlusIcon size={16} />
                              </button>
                            </div>
                          </div>
                        </div>
                        {/* Square thumbnail on a light grey tile */}
                        <LocalizedClientLink
                          href={{
                            pathname: "/products/[handle]",
                            params: { handle: item.product_handle ?? "" },
                          }}
                          className="relative shrink-0 w-[72px] h-[72px] bg-[#f0f0f0]"
                        >
                          {item.thumbnail && (
                            <Image
                              src={item.thumbnail}
                              fill
                              sizes="72px"
                              alt={item.product_title ?? "product image"}
                              className="object-contain"
                            />
                          )}
                        </LocalizedClientLink>
                      </div>
                    ))}
                </div>

                {/* Footer */}
                <div className="footer-modal bg-white border-t border-[#eee] bottom-0 left-0 w-full font-[system-ui]">
                  <div className="flex items-center justify-around lg:gap-14 gap-8 px-6 py-4 border-b border-line">
                    <div
                      className="item flex flex-col justify-center items-center gap-1 cursor-pointer group hover:text-hoverGray duration-300 ease-in-out"
                      onClick={() => handleActiveTab("note")}
                    >
                      <Icon.NotePencilIcon className="text-xl" />
                      <div className="text-title">{t("note")}</div>
                    </div>
                    <div
                      className={`item flex flex-col justify-center items-center gap-1 group duration-300 ease-in-out ${(cartState?.promotions ?? []).length > 0 ? "opacity-40 cursor-not-allowed" : "cursor-pointer hover:text-hoverGray"}`}
                      onClick={() => (cartState?.promotions ?? []).length === 0 && handleActiveTab("coupon")}
                      title={(cartState?.promotions ?? []).length > 0 ? (t("couponAlreadyApplied") || "A coupon is already applied. Remove it first to apply a new one.") : undefined}
                    >
                      <Icon.TagIcon className="text-xl" />
                      <div className="text-title">{t("coupon")}</div>
                    </div>
                  </div>
                  {/* Subtotal */}
                  <div className="flex items-center justify-between pt-5 px-6">
                    <div className="text-[17px] font-semibold text-black">
                      {t("subtotal")}
                    </div>
                    <div className="text-[17px] font-semibold text-black">
                      {convertToLocale({
                        locale,
                        amount: cartState.original_item_total ?? original_item_total,
                        currency_code: cartState.currency_code,
                      })}
                    </div>
                  </div>

                  {/* Discount lines */}
                  {cartState.promotions && cartState.promotions.length > 0 && (
                    <div className="px-6">
                      {cartState.promotions.map((promo) => (
                        <div key={promo.id} className="flex items-center justify-between">
                          <div className="text-[16px] font-normal text-christmasText">
                            {promo.code ?? t("discount")}
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-title">
                              -{convertToLocale({
                                locale,
                                amount: cartState.discount_total ?? 0,
                                currency_code: cartState.currency_code,
                              })}
                            </span>
                            {!promo.is_automatic && (
                              <button
                                onClick={() => promo.code && handleRemovePromotion(promo.code)}
                                disabled={isRemovingPromo === promo.code}
                                className="text-christmasText hover:text-black transition-colors disabled:opacity-50"
                                aria-label={t("remove")}
                              >
                                {isRemovingPromo === promo.code ? (
                                  <div className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin" />
                                ) : (
                                  <span className="flex items-center gap-1">
                                    <Icon.TrashIcon size={16} />
                                    {t("remove")}
                                  </span>
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Shipping options */}
                  {shippingOptions.length > 0 && (
                    <div className="flex items-start justify-between px-6">
                      <div className="text-[16px] font-normal text-christmasText shrink-0 pt-0.5">
                        {t("shipping")}
                      </div>
                      <div className="flex flex-col gap-1 items-end">
                        {shippingOptions.map((option) => {
                          const price = option.amount ?? option.calculated_price?.calculated_amount ?? 0
                          const isFree = price === 0
                          return (
                            <label
                              key={option.id}
                              className="flex items-center gap-2 cursor-pointer"
                            >
                              <input
                                type="radio"
                                name="cart-shipping-option"
                                value={option.id}
                                checked={selectedShippingOption === option.id}
                                onChange={() => handleShippingChange(option.id)}
                                disabled={isSettingShipping}
                                className="w-4 h-4 accent-black"
                              />
                              <span className="text-[14px]">
                                {option.name}:{" "}
                                <span className="text-[15px] font-semibold">
                                  {isFree
                                    ? t("free") || "Free"
                                    : convertToLocale({
                                        locale,
                                        amount: price,
                                        currency_code: cartState.currency_code,
                                      })}
                                </span>
                              </span>
                            </label>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  {/* Total with inline VAT */}
                  <div className="flex items-center justify-between pt-6 px-6">
                    <div className="body1 font-medium">{t("total")}</div>
                    <div className="body1 font-medium flex flex-wrap items-baseline gap-x-1 justify-end">
                      <span className="text-xl">
                        {convertToLocale({
                          locale,
                          amount: total,
                          currency_code: cartState.currency_code,
                        })}
                      </span>
                      {taxTotal > 0 && (
                        <span className="text-[14px] font-normal ">
                          ({t("includes")} <span className="text-[16px] font-semibold text-black">{convertToLocale({
                              locale,
                              amount: taxTotal,
                              currency_code: cartState.currency_code,
                            })}</span> {t("vat")}
                          {/* {cartState.region?.countries?.[0]?.display_name && (
                            <> {t("estimatedFor")} {cartState.region.countries[0].display_name}</>
                          )} */}
                          )
                          
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col gap-y-3 p-6">
                    <LocalizedClientLink
                      href={"/cart"}
                      className={buttonVariants({ variant: "secondary", size: "large", className: "w-full" })}
                      onClick={() => setCartDropdownOpen(false)}
                    >
                      {t("viewBasket")}
                    </LocalizedClientLink>
                    <LocalizedClientLink
                      href={{ pathname: "/checkout", query: { step } }}
                      className={buttonVariants({ size: "large", className: "w-full text-[17px]" })}
                      onClick={() => setCartDropdownOpen(false)}
                    >
                      <Icon.LockSimpleIcon size={18} weight="fill" />
                      {t("checkout")}
                    </LocalizedClientLink>
                  </div>

                  <div
                    className={`tab-item note-block ${
                      activeTab === "note" ? "active" : ""
                    }`}
                  >
                    <div className="px-6 py-4 border-b border-line">
                      <div className="item flex items-center gap-3 cursor-pointer">
                        <Icon.NotePencil className="text-xl" />
                        <div className="caption1">{t("note")}</div>
                      </div>
                    </div>
                    <div className="form pt-4 px-6">
                      <textarea
                        name="form-note"
                        id="form-note"
                        rows={4}
                        placeholder={t("notePlaceholder")}
                        className="caption1 py-3 px-4 bg-surface border-line rounded-md w-full"
                      ></textarea>
                    </div>
                    <div className="block-button text-center p-6 ">
                      <div
                        className={buttonVariants({ size: "large", className: "w-full cursor-pointer" })}
                        onClick={() => setActiveTab("")}
                      >
                        {t("save")}
                      </div>
                      <div
                        onClick={() => setActiveTab("")}
                        className="hover:text-hoverGray cursor-pointer text-[16px] font-normal mt-[10px]"
                      >
                        {t("cancel")}
                      </div>
                    </div>
                  </div>

                  <div
                    className={`tab-item note-block ${
                      activeTab === "coupon" ? "active" : ""
                    }`}
                  >
                    <div className="px-6 py-4 border-b border-line">
                      <div className="item flex items-center gap-3 cursor-pointer">
                        <Icon.Tag className="text-xl" />
                        <div className="caption1">{t("addCouponCode")}</div>
                      </div>
                    </div>
                    <div className="form pt-6 px-6">
                      {/* Input and Apply Button Row */}
                      <div className="flex gap-2 mb-4">
                        <input
                          className="flex-1 border-2 border-line px-4 py-3 rounded-lg text-base font-medium transition-colors focus:outline-none focus:border-black disabled:bg-gray-50 disabled:cursor-not-allowed"
                          id="select-discount"
                          type="text"
                          placeholder={t("discountCode")}
                          value={couponCode}
                          onChange={(e) => {
                            setCouponCode(e.target.value)
                            setCouponError(null)
                          }}
                          onKeyPress={(e) => {
                            if (e.key === "Enter") {
                              applyCoupon()
                            }
                          }}
                          disabled={isApplyingCoupon || couponSuccess}
                        />
                        <button
                          onClick={applyCoupon}
                          disabled={
                            isApplyingCoupon ||
                            couponSuccess ||
                            !couponCode.trim()
                          }
                          className={buttonVariants({ size: "large", className: "min-w-[120px]" })}
                        >
                          {isApplyingCoupon ? (
                            <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          ) : couponSuccess ? (
                            <Icon.CheckCircle size={20} weight="fill" />
                          ) : (
                            t("apply")
                          )}
                        </button>
                      </div>

                      {/* Error Message */}
                      {couponError && (
                        <div className="flex gap-2 items-start mb-4 p-3 bg-christmas bg-opacity-20 border border-christmas rounded-lg">
                          <Icon.WarningCircle
                            size={18}
                            weight="fill"
                            className="text-christmas flex-shrink-0 mt-0.5"
                          />
                          <p className="text-sm font-medium text-christmas">
                            {couponError}
                          </p>
                        </div>
                      )}

                      {/* Success Message */}
                      {couponSuccess && (
                        <div className="flex gap-2 items-start mb-4 p-3 bg-green-50 border border-green-200 rounded-lg">
                          <Icon.CheckCircle
                            size={18}
                            weight="fill"
                            className="text-green-600 flex-shrink-0 mt-0.5"
                          />
                          <p className="text-sm font-medium text-green-600">
                            {t("couponApplied") ||
                              "Coupon applied successfully!"}
                          </p>
                        </div>
                      )}

                      {/* Helper Text */}
                      {!couponError && !couponSuccess && (
                        <p className="text-xs text-gray-500 mb-4">
                          {t("enterValidCode") ||
                            "Enter your promo code and press Enter or click Apply"}
                        </p>
                      )}
                    </div>

                    <div className="block-button text-center p-6 border-t border-line">
                      <div
                        className="hover:text-hoverGray cursor-pointer text-[16px] font-normal"
                        onClick={() => setActiveTab("")}
                      >
                        {t("close")}
                      </div>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div>
                <div className="flex py-16 px-6 flex-col gap-y-3 items-center justify-center text-center font-[system-ui]">
                  <EmptyCartIcon className="w-[160px] mb-4" />

                  <div className="text-[24px] leading-[32px] font-semibold text-black">
                    {t("emptyHeading")}
                  </div>
                  <div className="text-[15px] leading-[22px] text-[#666]">
                    {t("emptyDescription")}
                  </div>

                  {/* CTA Button */}
                  <div>
                    <LocalizedClientLink
                      href={"/products"}
                      className={buttonVariants({ size: "large", className: "mt-4 px-10" })}
                      onClick={() => setCartDropdownOpen(false)}
                    >
                      {t("returnToShop")}
                    </LocalizedClientLink>
                  </div>
                </div>
              </div>
            )}
          </PopoverPanel>
        </Transition>
      </Popover>
    </div>
  )
}

export default CartDropdown
