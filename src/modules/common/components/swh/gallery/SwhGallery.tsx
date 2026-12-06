"use client"
import React, { useState, useCallback, useRef, useEffect } from "react"
import Image from "next/image"
import { createPortal } from "react-dom"
import * as Icon from "@phosphor-icons/react/dist/ssr"
import DynamicImage from "../utilities/DynamicImage"
import { FaArrowLeft, FaArrowRight } from "react-icons/fa6"
import { MdChevronLeft, MdChevronRight } from "react-icons/md"
import { motion, AnimatePresence } from "framer-motion"

interface GalleryImage {
  url: string
  alt?: string
}

export interface SwhGalleryProps {
  images: GalleryImage[]
  productTitle: string
  className?: string
  /**
   * Where the thumbnails go:
   * - "left" (default): a vertical column beside the preview, desktop only;
   * - "bottom": the preview on top and a horizontal thumbnail slider under
   *   it, proportioned like hecten.com (4 thumbnails across, 10px gaps;
   *   scrolls left/right, arrow buttons appear when it overflows); desktop
   *   and tablet only, like the left layout.
   */
  thumbnailPosition?: "left" | "bottom"
}

const SwhGallery = ({
  images,
  productTitle,
  className = "",
  thumbnailPosition = "left",
}: SwhGalleryProps) => {
  const isBottom = thumbnailPosition === "bottom"
  const [currentIndex, setCurrentIndex] = useState(0)
  const [direction, setDirection] = useState(0)
  const [isPopupOpen, setIsPopupOpen] = useState(false)
  // Width / height of the image shown in the popup, so its white box fits it
  const [popupRatio, setPopupRatio] = useState(1)
  const [isHovering, setIsHovering] = useState(false)
  const [touchStart, setTouchStart] = useState(0)
  const [touchEnd, setTouchEnd] = useState(0)
  // Bottom slider: whether there is more to scroll in each direction.
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)

  const thumbnailContainerRef = useRef<HTMLDivElement>(null)
  const thumbnailRefs = useRef<(HTMLDivElement | null)[]>([])

  const handlePrevious = useCallback(() => {
    setDirection(-1)
    setCurrentIndex((prev) => (prev === 0 ? images.length - 1 : prev - 1))
  }, [images.length])

  const handleNext = useCallback(() => {
    setDirection(1)
    setCurrentIndex((prev) => (prev === images.length - 1 ? 0 : prev + 1))
  }, [images.length])

  const handleThumbnailClick = useCallback((index: number) => {
    setCurrentIndex(index)
  }, [])

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    setTouchStart(e.targetTouches[0].clientX)
  }, [])

  const handleTouchEnd = useCallback(
    (e: React.TouchEvent) => {
      setTouchEnd(e.changedTouches[0].clientX)
      const distance = touchStart - e.changedTouches[0].clientX
      const minSwipeDistance = 50

      if (Math.abs(distance) > minSwipeDistance) {
        if (distance > 0) {
          handleNext()
        } else {
          handlePrevious()
        }
      }
    },
    [touchStart, handleNext, handlePrevious]
  )

  const updateScrollButtons = useCallback(() => {
    const el = thumbnailContainerRef.current
    if (!el || !isBottom) return
    setCanScrollLeft(el.scrollLeft > 1)
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 1)
  }, [isBottom])

  useEffect(() => {
    const activeThumbnail = thumbnailRefs.current[currentIndex]
    const container = thumbnailContainerRef.current
    if (!activeThumbnail || !container) return

    if (isBottom) {
      // Scroll only the strip (scrollIntoView could also scroll the page),
      // centring the active thumbnail.
      container.scrollTo({
        left:
          activeThumbnail.offsetLeft -
          (container.clientWidth - activeThumbnail.clientWidth) / 2,
        behavior: "smooth",
      })
      return
    }

    activeThumbnail.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
    })
  }, [currentIndex, isBottom])

  // Keep the slider arrows in sync with the strip's size and position.
  useEffect(() => {
    const el = thumbnailContainerRef.current
    if (!el || !isBottom) return
    updateScrollButtons()
    const observer = new ResizeObserver(updateScrollButtons)
    observer.observe(el)
    return () => observer.disconnect()
  }, [isBottom, images.length, updateScrollButtons])

  const scrollThumbnails = (dir: -1 | 1) => {
    const el = thumbnailContainerRef.current
    if (!el) return
    el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: "smooth" })
  }

  if (!images || images.length === 0) {
    return null
  }

  const slideVariants = {
    enter: (dir: number) => ({
      x: dir > 0 ? 500 : -500,
     
    }),
    center: {
      zIndex: 1,
      x: 0,

    },
    exit: (dir: number) => ({
      zIndex: 0,
      x: dir > 0 ? -500 : 500,
   
    }),
  }

  const renderThumbnail = (image: GalleryImage, index: number, sizeClass = "") => (
    <div
      key={index}
      ref={(el) => {
        thumbnailRefs.current[index] = el
      }}
      onClick={() => handleThumbnailClick(index)}
      className={`relative flex-shrink-0  overflow-hidden transition-all duration-300 cursor-pointer ${sizeClass} ${
        // Light grey behind the (transparent) product shots, as on hecten.com
        isBottom ? "bg-[#f0f0f0]" : ""
      } ${
        isBottom
          ? // As on hecten.com: active at full opacity, no border; others faded.
            currentIndex === index
            ? "opacity-100"
            : "opacity-40 hover:opacity-100"
          : currentIndex === index
            ? "border border-black"
            : "opacity-60 hover:opacity-100"
      }`}
      style={{ aspectRatio: "3/4" }}
    >
      <DynamicImage
        url={image.url}
        alt={image.alt || `${productTitle} - Image ${index + 1}`}
      />
    </div>
  )

  const sliderArrowClass =
    "absolute top-1/2 -translate-y-1/2 z-10 w-[32px] h-[32px] rounded-full bg-white hover:bg-black text-black hover:text-white flex items-center justify-center text-[12px] border-0 outline-none cursor-pointer select-none transition-colors"

  return (
    <>
      <div
        className={
          isBottom
            ? `flex flex-col gap-[10px] ${className}`
            : `grid grid-cols-1 md:grid-cols-[70px_1fr] gap-2 md:gap-4 md:items-start ${className}`
        }
      >
        {/* Thumbnail Carousel - Vertical on Desktop */}
        {!isBottom && (
          <div
            ref={thumbnailContainerRef}
            className="flex flex-col gap-2 max-md:flex-row md:flex-col overflow-y-auto max-md:overflow-x-auto max-md:hidden scrollbar-hide max-h-[70vh]"
          >
            {images.map((image, index) => renderThumbnail(image, index))}
          </div>
        )}

        {/* Main Gallery */}

        <div
          className={`relative cursor-zoom-in overflow-hidden h-fit ${
            isBottom ? "bg-[#f0f0f0]" : ""
          }`}
          onMouseEnter={() => setIsHovering(true)}
          onMouseLeave={() => setIsHovering(false)}
          onClick={() => setIsPopupOpen(true)}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <AnimatePresence initial={false} custom={direction} mode="wait">
            <motion.div
              key={currentIndex}
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.2, type:"tween" }}
            >
              <DynamicImage
                url={images[currentIndex].url}
                alt={
                  images[currentIndex].alt ||
                  `${productTitle} - Image ${currentIndex + 1}`
                }
                className="object-cover aspect-[3/4]"
              />
            </motion.div>
          </AnimatePresence>

          {/* Navigation Buttons — bottom layout: as on hecten.com, small
              translucent squares that are always visible; no "previous" on
              the first image, no "next" on the last */}
          {images.length > 1 && isBottom && (
            <>
              {currentIndex > 0 && (
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    handlePrevious()
                  }}
                  aria-label="Previous image"
                  className="absolute left-[10px] top-1/2 -translate-y-1/2 z-10 w-[42px] h-[42px] rounded-[4px] bg-white/75 hover:bg-white text-black flex items-center justify-center cursor-pointer select-none transition-colors"
                >
                  <MdChevronLeft size={22} />
                </button>
              )}
              {currentIndex < images.length - 1 && (
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    handleNext()
                  }}
                  aria-label="Next image"
                  className="absolute right-[10px] top-1/2 -translate-y-1/2 z-10 w-[42px] h-[42px] rounded-[4px] bg-white/75 hover:bg-white text-black flex items-center justify-center cursor-pointer select-none transition-colors"
                >
                  <MdChevronRight size={22} />
                </button>
              )}
            </>
          )}
          {images.length > 1 && !isBottom && (
            <div className="">
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  handlePrevious()
                }}
                aria-label="Previous image"
                className="absolute left-0 sm:left-[30px] top-1/2 -translate-y-1/2 z-10 w-[45px] h-[45px] rounded-full bg-white hover:bg-black text-black hover:text-white flex flex-col items-center justify-center border-0 outline-none cursor-pointer select-none"
                style={{
                  boxShadow: "0 10px 10px rgba(0, 0, 0, 0.11)",
                  opacity: isHovering ? 1 : 0,
                  transform: isHovering ? "translateX(0)" : "translateX(-20px)",
                  transition: "all 250ms cubic-bezier(0.645, 0.045, 0.355, 1)",
                  pointerEvents: isHovering ? "auto" : "none",
                }}
              >
                <FaArrowLeft />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  handleNext()
                }}
                aria-label="Next image"
                className="absolute right-0 sm:right-[30px] top-1/2 -translate-y-1/2 z-10 w-[45px] h-[45px] rounded-full bg-white hover:bg-black text-black hover:text-white flex flex-col items-center justify-center border-0 outline-none cursor-pointer select-none"
                style={{
                  boxShadow: "0 10px 10px rgba(0, 0, 0, 0.11)",
                  opacity: isHovering ? 1 : 0,
                  transform: isHovering ? "translateX(0)" : "translateX(20px)",
                  transition: "all 250ms cubic-bezier(0.645, 0.045, 0.355, 1)",
                  pointerEvents: isHovering ? "auto" : "none",
                }}
              >
                <FaArrowRight />
              </button>
            </div>
          )}

          {/* Image Counter */}
          {/* {images.length > 1 && (
                <div className="absolute top-3 right-3 bg-black/70 text-white px-3 py-1 rounded-full text-sm">
                  {currentIndex + 1} / {images.length}
                </div>
              )} */}
        </div>

        {/* Thumbnail slider - horizontal, under the preview */}
        {/* Sized like hecten.com: 4 thumbnails (3:4) fill the gallery width
            with 10px gaps, the rest slide in. Hidden on phones, where the
            preview itself is swiped. */}
        {isBottom && images.length > 1 && (
          <div className="relative max-md:hidden">
            <div
              ref={thumbnailContainerRef}
              onScroll={updateScrollButtons}
              className="flex flex-row gap-[10px] overflow-x-auto scrollbar-hide snap-x scroll-smooth"
            >
              {images.map((image, index) =>
                renderThumbnail(image, index, "w-[calc((100%-30px)/4)] snap-start")
              )}
            </div>
            {canScrollLeft && (
              <button
                type="button"
                onClick={() => scrollThumbnails(-1)}
                aria-label="Scroll thumbnails left"
                className={`${sliderArrowClass} left-1`}
                style={{ boxShadow: "0 4px 10px rgba(0, 0, 0, 0.15)" }}
              >
                <FaArrowLeft />
              </button>
            )}
            {canScrollRight && (
              <button
                type="button"
                onClick={() => scrollThumbnails(1)}
                aria-label="Scroll thumbnails right"
                className={`${sliderArrowClass} right-1`}
                style={{ boxShadow: "0 4px 10px rgba(0, 0, 0, 0.15)" }}
              >
                <FaArrowRight />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Popup Modal Gallery: portalled to <body> and above everything,
          header search (z-70) and mobile menu (z-110) included */}
      {isPopupOpen && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[1000] bg-[#000] flex items-center justify-center"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <button
            onClick={() => setIsPopupOpen(false)}
            className="absolute top-4 right-4 z-50 cursor-pointer text-white hover:text-gray-300 transition-colors"
            aria-label="Close gallery"
          >
            <Icon.X size={32} weight="bold" />
          </button>

          <div className="relative w-full h-full flex items-center justify-center">
            {/* Black sides, the image itself on white (product photos are
                often transparent PNGs), sized to the image's own ratio */}
            <div
              className="relative bg-white"
              style={{
                aspectRatio: popupRatio,
                width: `min(calc(100vw - 140px), calc((100vh - 100px) * ${popupRatio}))`,
              }}
            >
              <Image
                key={images[currentIndex].url}
                src={images[currentIndex].url}
                alt={
                  images[currentIndex].alt ||
                  `${productTitle} - Image ${currentIndex + 1}`
                }
                fill
                className="object-contain"
                sizes="100vw"
                onLoad={(e) => {
                  const img = e.currentTarget
                  if (img.naturalWidth && img.naturalHeight) {
                    setPopupRatio(img.naturalWidth / img.naturalHeight)
                  }
                }}
                onClick={(e) => e.stopPropagation()}
              />
            </div>

            {/* Popup Navigation */}
            {images.length > 1 && (
              <>
                <button
                  onClick={handlePrevious}
                  aria-label="Previous image"
                  className="absolute left-4 top-1/2 transform -translate-y-1/2 flex items-center justify-center w-12 h-12 bg-white/10 hover:bg-white/25 text-white rounded-full transition-colors"
                >
                  <FaArrowLeft />
                </button>
                <button
                  onClick={handleNext}
                  aria-label="Next image"
                  className="absolute right-4 top-1/2 transform -translate-y-1/2 flex items-center justify-center w-12 h-12 bg-white/10 hover:bg-white/25 text-white rounded-full transition-colors"
                >
                  <FaArrowRight />
                </button>

                {/* Popup Counter */}
                <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 bg-white/10 text-white px-4 py-2 rounded-full text-sm">
                  {currentIndex + 1} / {images.length}
                </div>
              </>
            )}
          </div>
        </div>,
        document.body
      )}
    </>
  )
}

export default SwhGallery
