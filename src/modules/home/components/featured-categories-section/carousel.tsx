"use client"

import Image from "next/image"
import { useTranslations } from "next-intl"
import { useRouter } from "@i18n/navigation"
import ScrollCarousel from "@modules/common/components/scroll-carousel"

export type FeaturedCategory = {
  id: string
  name: string
  thumbnail?: string
  segments: string[]
}

// Hecten's featured-category colours, used in turn behind cards without an
// image (a category's thumbnail, when set, is the card background instead)
const CARD_COLORS = ["#0693e3", "#00d084", "#ff6900", "#9b51e0", "#fcb900"]

const CategoryCard = ({
  category,
  color,
}: {
  category: FeaturedCategory
  color: string
}) => {
  const t = useTranslations("HomePage.FeaturedCategories")
  const router = useRouter()

  return (
    <article
      className="relative isolate flex flex-col items-center justify-center gap-y-6 h-[500px] px-12 py-10 overflow-hidden text-white text-center"
      style={category.thumbnail ? undefined : { backgroundColor: color }}
    >
      {category.thumbnail ? (
        <>
          {/* The category image fills the card, with a dim plus a darker
              centre so the name and button read on any photo */}
          <Image
            src={category.thumbnail}
            alt=""
            fill
            unoptimized
            sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 85vw"
            className="-z-10 object-cover"
          />
          <div
            aria-hidden
            className="absolute inset-0 -z-10 bg-black/35 bg-[radial-gradient(ellipse_at_center,rgba(0,0,0,0.35)_0%,rgba(0,0,0,0)_70%)]"
          />
        </>
      ) : (
        // No image: the rotating colour with a 30% black dim, as on Hecten
        <div aria-hidden className="absolute inset-0 -z-10 bg-black/30" />
      )}
      <h3 className="text-[24px] leading-[30px] font-semibold [text-shadow:0_1px_8px_rgba(0,0,0,0.45)]">
        {category.name}
      </h3>
      <button
        type="button"
        onClick={() =>
          router.push({
            pathname: "/[...category]",
            params: { category: category.segments },
          })
        }
        className="px-[23.328px] py-[12.672px] rounded-full bg-[#32373c] font-[system-ui] text-[16px] leading-[24px] text-white shadow-[0_4px_14px_rgba(0,0,0,0.3)] hover:bg-black duration-300"
      >
        {t("shop")}
      </button>
    </article>
  )
}

/** 1 card (with the next peeking) on phones, 2 on tablets, 3 on desktop */
export default function FeaturedCategoriesCarousel({
  categories,
}: {
  categories: FeaturedCategory[]
}) {
  const t = useTranslations("HomePage.FeaturedCategories")

  return (
    <ScrollCarousel
      previousLabel={t("previous")}
      nextLabel={t("next")}
      trackClassName="gap-[10px]"
      itemClassName="w-[85%] md:w-[calc((100%-10px)/2)] lg:w-[calc((100%-20px)/3)]"
      items={categories.map((category, i) => ({
        key: category.id,
        node: (
          <CategoryCard
            category={category}
            color={CARD_COLORS[i % CARD_COLORS.length]}
          />
        ),
      }))}
    />
  )
}
