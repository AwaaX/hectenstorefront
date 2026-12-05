import LocalizedClientLink from "@modules/common/components/localized-client-link"
import EmptyCartIcon from "@modules/common/icons/empty-cart"
import { getTranslations } from "next-intl/server"
import { buttonVariants } from "@modules/common/components/button"

const EmptyCartMessage = async () => {
  const t = await getTranslations("Cart.Empty")

  return (
    <div className="flex py-16 flex-col items-center justify-center text-center font-[system-ui]">
      <EmptyCartIcon className="w-[200px] small:w-[260px] mb-10" />

      <h1 className="text-[28px] leading-[36px] small:text-[40px] small:leading-[48px] font-semibold text-[#111]">
        {t("heading")}
      </h1>
      <p className="mt-3 text-[16px] leading-[24px] text-[#666] px-5">
        {t("description")}
      </p>

      {/* CTA Button */}
      <LocalizedClientLink
        href={"/products"}
        className={buttonVariants({ size: "large", className: "mt-10 px-11 text-[17px]" })}
      >
        {t("cta")}
      </LocalizedClientLink>
    </div>
  )
}

export default EmptyCartMessage
