import Image from "next/image"
import { clx } from "@medusajs/ui"

import type { StoreSwatchVisual } from "types/swatches"

/**
 * The picture inside a swatch: the small image, else the colour / gradient
 * as background. Fills its parent; the parent sets size, shape and frame.
 * Labels have no picture (callers draw text instead).
 */
export const SwatchFill = ({
  swatch,
  sizes = "60px",
  imageClassName,
}: {
  swatch: StoreSwatchVisual
  sizes?: string
  imageClassName?: string
}) => {
  if (swatch.type === "image" && swatch.image_url) {
    return (
      <Image
        src={swatch.image_url}
        alt=""
        fill
        sizes={sizes}
        className={clx("object-contain", imageClassName)}
      />
    )
  }
  if (!swatch.css) return null
  return <span aria-hidden className="absolute inset-0" style={{ background: swatch.css }} />
}

/** A diagonal line over an unavailable swatch, as on hecten.com. */
export const SwatchCross = () => (
  <span
    aria-hidden
    className="pointer-events-none absolute inset-0 z-[2]"
    style={{
      background:
        "linear-gradient(to top left, transparent calc(50% - 1px), rgba(0,0,0,.55) 50%, transparent calc(50% + 1px))",
    }}
  />
)

/** True when the swatch draws a picture (colour, gradient, image). */
export const isVisualSwatch = (s: StoreSwatchVisual | null | undefined): s is StoreSwatchVisual =>
  !!s && s.type !== "label" && (!!s.css || !!s.image_url)
