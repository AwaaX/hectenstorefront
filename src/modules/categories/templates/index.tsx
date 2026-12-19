import { notFound } from "next/navigation"
import { Suspense } from "react"

import InteractiveLink from "@modules/common/components/interactive-link"
import SkeletonProductGrid from "@modules/skeletons/templates/skeleton-product-grid"
import RefinementList from "@modules/store/components/refinement-list"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"
import PaginatedProducts from "@modules/store/templates/paginated-products"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { HttpTypes } from "@medusajs/types"
import parse from "html-react-parser"
import ReadMore from "@modules/common/components/read-more"
import { ExtendedProductCategory } from "@lib/data/categories"

export default function CategoryTemplate({
  category,
  sortBy,
  page,
  filterParams,
}: {
  category: ExtendedProductCategory
  sortBy?: SortOptions
  page?: string
  filterParams?: Record<string, string | string[] | undefined>
}) {
  const pageNumber = page ? parseInt(page) : 1
  // Translated brief for this locale, else the brief module's (French) one
  const intro = category?.brief || category?.category_brief?.brief
  const sort = sortBy || "created_at"
  // Title and intro sit in the product column, beside the filters sidebar
  const header = (
    <>
      {/* Same type as hecten.com: bold 32px title, as written (no title case). Smaller on
          phones so the first products show above the fold. */}
      <h1 className="mb-2 md:mb-6 text-left text-[22px] leading-[30px] md:text-[32px] md:leading-[48px] font-bold text-[#000]">
        {category?.name}
      </h1>
      {intro && (
        <ReadMore
          words={50}
          wordsMobile={22}
          className="category-intro"
          buttonClassName="underline font-medium text-[15px]"
        >
          {parse(intro)}
        </ReadMore>
      )}
    </>
  )
  // Long description under the pagination, same width as the product grid
  const footer = category?.description ? (
    <ReadMore words={150} className="christmas-product-description">
      {parse(category.description)}
    </ReadMore>
  ) : null
  return (
    <div className="container">
      <PaginatedProducts
        header={header}
        footer={footer}
        sortBy={sort}
        page={pageNumber}
        categoryId={category?.id}
        categoryHandle={category?.handle}
        filterParams={filterParams}
      />
    </div>
  )
}
