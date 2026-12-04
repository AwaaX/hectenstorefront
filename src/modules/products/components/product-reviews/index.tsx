"use client"

import { getProductReviews } from "../../../../lib/data/products"
import { Star, StarSolid } from "@medusajs/icons"
import { StoreProductReview } from "../../../../types/global"
import { Heading } from "@medusajs/ui"
import { useTranslations } from "next-intl"
import { useState, useEffect } from "react"
import ProductReviewsForm from "./form"
type ProductReviewsProps = {
  productId: string
  /**
   * Inside the product page's tabs section: no big centred heading (the
   * section has its own) and a plain "no reviews yet" line, as on hecten.com.
   */
  inline?: boolean
}

export default function ProductReviews({ productId, inline = false }: ProductReviewsProps) {
  const t = useTranslations("Product.Reviews")
  const [page, setPage] = useState(1)
  const defaultLimit = 10
  const [reviews, setReviews] = useState<StoreProductReview[]>([])
  const [rating, setRating] = useState(0)
  const [hasMoreReviews, setHasMoreReviews] = useState(false)
  const [count, setCount] = useState(0)

  useEffect(() => {
    getProductReviews({
      productId,
      limit: defaultLimit,
      offset: (page - 1) * defaultLimit,
    }).then(({ reviews: paginatedReviews, average_rating, count, limit }) => {
      setReviews((prev) => {
        const newReviews = paginatedReviews.filter(
          (review) => !prev.some((r) => r.id === review.id)
        )
        return [...prev, ...newReviews]
      })
      setRating(Math.round(average_rating))
      setHasMoreReviews(count > limit * page)
      setCount(count)
    })
  }, [page])

  // Hecten theme: semibold title, orange/grey stars, #494949 body, light
  // divider, author in small grey text.
  function Review({ review }: { review: StoreProductReview }) {
    return (
      <div className="flex flex-col gap-y-2 pb-5 border-b border-[#eee]">
        <div className="flex flex-wrap gap-x-3 gap-y-1 items-center">
          <div className="flex gap-x-[1px]" aria-label={`${review.rating}/5`}>
            {Array.from({ length: 5 }).map((_, index) => (
              <StarSolid
                key={index}
                className={index < review.rating ? "text-[#ff9a3c]" : "text-[#ccc]"}
              />
            ))}
          </div>
          {review.title && (
            <strong className="text-[15px] leading-[22.5px] font-semibold text-[#111]">
              {review.title}
            </strong>
          )}
        </div>
        <p className="text-[15px] leading-[22.5px] text-[#494949]">{review.content}</p>
        <p className="text-[13px] leading-[19.5px] text-[#565656]">
          {review.first_name} {review.last_name}
        </p>
      </div>
    )
  }

  return (
    <div className={inline ? "" : "product-page-constraint"}>
      {!inline && (
      <div className="flex flex-col items-center text-center mb-16">
        <div className="text-center">
          <Heading
            level="h2"
            className="text-[24px] md:text-[42px] leading-normal  font-normal "
          >
            {t("heading")}
          </Heading>
          <p className="christmas-font ">{t("description")}</p>
        </div>
        <div className="flex gap-x-2 justify-center items-center">
          <div className="flex gap-x-2">
            {Array.from({ length: 5 }).map((_, index) => (
              <span key={index}>
                {!rating || index > rating ? (
                  <Star />
                ) : (
                  <StarSolid className="text-ui-tag-orange-icon" />
                )}
              </span>
            ))}
          </div>
          <span className="text-base-regular text-gray-600">
            {t("count", { count })}
          </span>
        </div>

      </div>
      )}
       { reviews.length === 0 && (
          <p
            className={
              inline
                ? "text-[16px] leading-[24px] text-[#494949] mb-6"
                : "christmas-font text-center text-2xl"
            }
          >
            {t("NoReviewText")}
          </p>
        )}
      <div className="grid grid-cols-1 small:grid-cols-2 gap-x-10 gap-y-6">
        {reviews.map((review) => (
          <Review key={review.id} review={review} />
        ))}
      </div>

      {hasMoreReviews && (
        <div className={inline ? "mt-6" : "flex justify-center mt-8"}>
          <button
            type="button"
            onClick={() => setPage(page + 1)}
            className="inline-flex items-center justify-center rounded-[4px] bg-[#ff6f3c] text-white text-[15px] leading-[18px] font-semibold px-[21px] py-[12px] transition-opacity hover:opacity-90"
          >
            {t("loadMore")}
          </button>
        </div>
      )}

      <ProductReviewsForm productId={productId} />
    </div>
  )
}
