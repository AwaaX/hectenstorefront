"use client"

import { getProductReviews } from "../../../../lib/data/products"
import { Star, StarSolid } from "@medusajs/icons"
import { StoreProductReview } from "../../../../types/global"
import { Button, Heading } from "@medusajs/ui"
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

  function Review({ review }: { review: StoreProductReview }) {
    return (
      <div className="flex flex-col gap-y-2 text-base-regular text-ui-fg-base">
        <div className="flex gap-x-2 items-center">
          {review.title && <strong>{review.title}</strong>}
          <div className="flex gap-x-1">
            {Array.from({ length: 5 }).map((_, index) => (
              <span key={index}>
                {index <= review.rating ? (
                  <StarSolid className="text-ui-tag-orange-icon" />
                ) : (
                  <Star />
                )}
              </span>
            ))}
          </div>
        </div>
        <div>{review.content}</div>
        <div className="border-t border-ui-border-base pt-4 text-sm-regular">
          {review.first_name} {review.last_name}
        </div>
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
      <div className="grid grid-cols-1 small:grid-cols-2 gap-x-6 gap-y-8">
        {reviews.map((review) => (
          <Review key={review.id} review={review} />
        ))}
      </div>

      {hasMoreReviews && (
        <div className="flex justify-center mt-8">
          <Button variant="secondary" onClick={() => setPage(page + 1)}>
            {t("loadMore")}
          </Button>
        </div>
      )}

      <ProductReviewsForm productId={productId} />
    </div>
  )
}
