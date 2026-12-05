import { Slot } from "@radix-ui/react-slot"
import { Spinner } from "@medusajs/icons"
import { clx } from "@medusajs/ui"
import { ButtonHTMLAttributes, forwardRef } from "react"

/**
 * The storefront's one button style, taken from the side cart (Hecten theme):
 * 6px corners everywhere, and
 * - primary:     orange fill (the "Checkout" button)
 * - secondary:   white with a light grey border (the "View basket" button)
 * - transparent: text only, for low-emphasis actions
 * - danger:      red fill, for destructive actions
 *
 * A drop-in for `@medusajs/ui`'s Button (same variant / size / isLoading /
 * asChild props). For links styled as buttons, use `buttonVariants()`.
 */

export type ButtonVariant = "primary" | "secondary" | "transparent" | "danger"
export type ButtonSize = "small" | "base" | "large" | "xlarge"

const VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-[#ef7a4c] text-white font-semibold hover:bg-[#e2683a]",
  secondary:
    "border border-[#ccc] bg-white text-black hover:border-black",
  transparent: "bg-transparent text-black hover:bg-black/5",
  danger: "bg-[#d93c3c] text-white font-semibold hover:bg-[#c13030]",
}

const SIZES: Record<ButtonSize, string> = {
  small: "h-9 px-4 text-[14px]",
  base: "h-10 px-5 text-[15px]",
  large: "h-[50px] px-6 text-[16px]",
  xlarge: "h-14 px-8 text-[17px]",
}

export const buttonVariants = ({
  variant = "primary",
  size = "base",
  className,
}: {
  variant?: ButtonVariant
  size?: ButtonSize
  className?: string
} = {}) =>
  clx(
    "relative inline-flex items-center justify-center gap-x-2 whitespace-nowrap rounded-[6px] leading-none transition-colors duration-200 outline-none focus-visible:ring-2 focus-visible:ring-[#ef7a4c]/40 disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50",
    VARIANTS[variant],
    SIZES[size],
    className
  )

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant | null
  size?: ButtonSize | null
  isLoading?: boolean
  /** Render the single child (e.g. a link) with the button's styles. */
  asChild?: boolean
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant,
      size,
      isLoading = false,
      asChild = false,
      className,
      disabled,
      children,
      type,
      ...props
    },
    ref
  ) => {
    const classes = buttonVariants({
      variant: variant ?? "primary",
      size: size ?? "base",
      className,
    })

    if (asChild) {
      return (
        <Slot ref={ref} className={classes} {...props}>
          {children}
        </Slot>
      )
    }

    return (
      <button
        ref={ref}
        type={type}
        className={classes}
        disabled={disabled || isLoading}
        aria-busy={isLoading || undefined}
        {...props}
      >
        {isLoading ? (
          <>
            <span className="invisible inline-flex items-center gap-x-2">
              {children}
            </span>
            <span className="absolute inset-0 flex items-center justify-center">
              <Spinner className="animate-spin" />
            </span>
          </>
        ) : (
          children
        )}
      </button>
    )
  }
)
Button.displayName = "Button"

export default Button
