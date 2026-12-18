// import { HttpTypes } from "@medusajs/types"
// import { clx } from "@medusajs/ui"
// import React from "react"

// type OptionSelectProps = {
//   option: HttpTypes.StoreProductOption
//   current: string | undefined
//   updateOption: (title: string, value: string) => void
//   title: string
//   disabled: boolean
//   "data-testid"?: string
// }

// const OptionSelect: React.FC<OptionSelectProps> = ({
//   option,
//   current,
//   updateOption,
//   title,
//   "data-testid": dataTestId,
//   disabled,
// }) => {
//   const filteredOptions = (option.values ?? []).map((v) => v.value)

//   return (
//     <div className="flex flex-col gap-y-3">
//       <span className="text-sm">Select {title}</span>
//       <div
//         className="flex flex-wrap justify-between gap-2"
//         data-testid={dataTestId}
//       >
//         {filteredOptions.map((v) => {
//           return (
//             <button
//               onClick={() => updateOption(option.id, v)}
//               key={v}
//               className={clx(
//                 "border-ui-border-base bg-ui-bg-subtle border text-small-regular h-10 rounded-rounded p-2 flex-1 ",
//                 {
//                   "border-ui-border-interactive": v === current,
//                   "hover:shadow-elevation-card-rest transition-shadow ease-in-out duration-150":
//                     v !== current,
//                 }
//               )}
//               style={{ flex: "auto"}}
//               disabled={disabled}
//               data-testid="option-button"
//             >
//               {v}
//             </button>
//           )
//         })}
//       </div>
//     </div>
//   )
// }

// export default OptionSelect

"use client"

import { HttpTypes } from "@medusajs/types"
import { clx } from "@medusajs/ui"
import React, { useState } from "react"
import Image from "next/image"
import { CaretDownIcon } from "@phosphor-icons/react/dist/ssr"
import { useTranslations } from "next-intl"

import { onlyUnique } from "@lib/util/only-unique"
import { optionValueFormatter } from "@lib/util/product-options"
import { isVisualSwatch, SwatchCross, SwatchFill } from "@modules/products/components/swatch"
import type { StoreSwatchOption, StoreSwatchValue } from "types/swatches"

type OptionSelectProps = {
  option: HttpTypes.StoreProductOption
  current: string
  updateOption: (option: Record<string, string>) => void
  title: string
  disabled: boolean
  toShowValues: string[]
  displayValues?: string[]
  formatValue?: (value: string) => string
  /**
   * Value → image URL. When given, values render as 60×60 image swatches
   * (as on hecten.com) instead of text buttons.
   */
  swatchImages?: Record<string, string>
  /** Shown after the label until a value is chosen, e.g. "Choose below". */
  placeholder?: string
  /**
   * The backend's resolved swatches for this option (GET /store/swatches).
   * When given, the option renders as its display mode says (swatches,
   * buttons or a dropdown) and the props above are fallbacks only.
   */
  resolved?: StoreSwatchOption
  /** Values with no variant in stock for the current choice: crossed out. */
  unavailable?: Set<string>
  "data-testid"?: string
}

const OptionSelect: React.FC<OptionSelectProps> = ({
  option,
  toShowValues,
  current,
  updateOption,
  title,
  displayValues,
  formatValue,
  swatchImages,
  placeholder,
  resolved,
  unavailable,
  "data-testid": dataTestId,
  disabled,
}) => {
  // Callers' formatter, else the backend's localized label of each value
  const show = formatValue ?? optionValueFormatter(option)

  if (resolved && resolved.values.length) {
    return (
      <ResolvedOptionSelect
        option={option}
        resolved={resolved}
        order={displayValues}
        current={current}
        updateOption={updateOption}
        title={title}
        placeholder={placeholder}
        show={formatValue}
        unavailable={unavailable}
        disabled={disabled}
        dataTestId={dataTestId}
      />
    )
  }

  const filteredOptions =
    displayValues ||
    (option.values ?? []).map((v: any) => v.value).filter(onlyUnique)

  const label = (
    <div className="text-[14px] leading-[21px] text-[#222]">
      {/* Spans sized explicitly: a global rule sets 15px/26px on bare spans */}
      <span className="text-[12px] leading-[21px] font-semibold uppercase tracking-[0.5px]">
        {title}
      </span>
      :
      <span className="pl-[3px] text-[14px] leading-[21px]">
        {current ? (show(current)) : placeholder}
      </span>
    </div>
  )

  if (swatchImages) {
    return (
      <div className="flex flex-col gap-y-[6px]">
        {label}
        <div className="flex flex-wrap gap-[5px]" data-testid={dataTestId}>
          {filteredOptions.map((v) => {
            const text = show(v)
            return (
              <button
                key={v}
                type="button"
                onClick={() => updateOption({ [option.id]: v })}
                title={text}
                aria-label={text}
                aria-pressed={v === current}
                disabled={disabled}
                data-testid="option-button"
                className={clx(
                  // As on hecten.com: 60px tiles on light grey with a 1px #ccc
                  // frame drawn over the image; the selected one turns dark
                  "relative w-[60px] h-[60px] p-0 bg-[#f0f0f0] disabled:cursor-not-allowed",
                  "before:content-[''] before:absolute before:inset-0 before:z-[1] before:border before:pointer-events-none before:transition-colors",
                  v === current
                    ? "before:border-[#353c4e]"
                    : "before:border-[#ccc] hover:before:border-[#888]"
                )}
              >
                <Image
                  src={swatchImages[v]}
                  alt=""
                  width={60}
                  height={60}
                  sizes="60px"
                  className="w-[60px] h-[60px] object-contain p-[2px]"
                />
              </button>
            )
          })}
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-y-3">
      {label}
      <div className="flex flex-wrap gap-2" data-testid={dataTestId}>
        {filteredOptions.map((v) => {
          if (option.title.toLowerCase() === "size") {
            if (toShowValues.length > 0) {
              if (toShowValues.includes(v)) {
                return (
                  <button
                    onClick={() => updateOption({ [option.id]: v })}
                    key={v}
                    className={clx(
                      "border-ui-border-base border text-[18px] font-normal rounded-rounded p-2 min-w-11",
                      {
                        "border-black": v === current,
                        "hover:border-black transition-shadow ease-in-out duration-150 hover:shadow-lg":
                          v !== current,
                      }
                    )}
                    disabled={disabled}
                    data-testid="option-button"
                  >
                    {show(v)}
                  </button>
                )
              } else {
                return
              }
            } else
              return (
                <button
                  onClick={() => updateOption({ [option.id]: v })}
                  key={v}
                  className={clx(
                    "border-ui-border-base border text-[18px] font-normal rounded-rounded p-2 min-w-11",
                    {
                      "border-black": v === current,
                      "hover:border-black transition-shadow ease-in-out duration-150 hover:shadow-lg":
                        v !== current,
                    }
                  )}
                  disabled={disabled}
                  data-testid="option-button"
                >
                  {show(v)}
                </button>
              )
          } else {
            return (
              <button
                onClick={() => updateOption({ [option.id]: v })}
                key={v}
                className={clx(
                  "border-ui-border-base border text-[18px] font-normal rounded-rounded p-2 min-w-11",
                  {
                    "border-black": v === current,
                    "hover:border-black transition-shadow ease-in-out duration-150 hover:shadow-lg":
                      v !== current,
                  }
                )}
                disabled={disabled}
                data-testid="option-button"
              >
                {show(v)}
              </button>
            )
          }
        })}
      </div>
    </div>
  )
}

export default OptionSelect

/**
 * An option drawn from the backend's resolved swatches:
 *   - swatch:   colour / multi-colour / gradient circles or squares, or
 *               60 px picture tiles (as on hecten.com), with a tooltip
 *   - button:   text buttons with the swatch's short label
 *   - dropdown: a native select
 * Values without stock for the current choice stay visible but crossed
 * out. Past `max_on_page` values, "Show all (N)" expands in place.
 */
const ResolvedOptionSelect = ({
  option,
  resolved,
  order,
  current,
  updateOption,
  title,
  placeholder,
  show,
  unavailable,
  disabled,
  dataTestId,
}: {
  option: HttpTypes.StoreProductOption
  resolved: StoreSwatchOption
  /** Value order from the caller (sizes, genders); else the backend's. */
  order?: string[]
  current: string
  updateOption: (option: Record<string, string>) => void
  title: string
  placeholder?: string
  show?: (value: string) => string
  unavailable?: Set<string>
  disabled: boolean
  dataTestId?: string
}) => {
  const t = useTranslations("Product.Actions")
  const [expanded, setExpanded] = useState(false)
  const { display } = resolved

  const values = order?.length
    ? [...resolved.values].sort((a, b) => {
        const ia = order.indexOf(a.value)
        const ib = order.indexOf(b.value)
        return (ia < 0 ? 1e9 : ia) - (ib < 0 ? 1e9 : ib)
      })
    : resolved.values
  // Short label, else the caller's formatting (sizes), else the localized title
  const text = (v: StoreSwatchValue) => v.label || (show ? show(v.value) : v.title)
  // The chosen value's full name (not its short label), as on hecten.com
  const name = (v: StoreSwatchValue) => (show ? show(v.value) : v.title)
  const chosen = values.find((v) => v.value === current)
  const choose = (v: StoreSwatchValue) => updateOption({ [option.id]: v.value })
  const isOff = (v: StoreSwatchValue) => !!unavailable?.has(v.value)

  const label = (
    <div className="text-[14px] leading-[21px] text-[#222]">
      {/* Spans sized explicitly: a global rule sets 15px/26px on bare spans */}
      <span className="text-[12px] leading-[21px] font-semibold uppercase tracking-[0.5px]">
        {title}
      </span>
      :
      <span className="pl-[3px] text-[14px] leading-[21px]">
        {chosen ? name(chosen) : current || placeholder}
      </span>
    </div>
  )

  if (display.mode === "dropdown") {
    return (
      <div className="flex flex-col gap-y-[6px]">
        {label}
        {/* A native select (keyboard and phone pickers for free), drawn like the
            other swatches: 46px high, #ccc frame that darkens on hover and turns
            dark on focus, grey placeholder, a chevron on the right */}
        <div className="relative w-full max-w-[360px]">
          <select
            value={current ?? ""}
            onChange={(e) => e.target.value && updateOption({ [option.id]: e.target.value })}
            disabled={disabled}
            aria-label={title}
            data-testid={dataTestId}
            className={clx(
              "peer h-[46px] w-full cursor-pointer appearance-none rounded-[3px] border bg-white pl-[14px] pr-[40px] text-[14px] leading-[20px] transition-colors",
              "border-[#ccc] hover:border-[#888] focus:border-[#353c4e] focus:outline-none focus:ring-1 focus:ring-[#353c4e]",
              "disabled:cursor-not-allowed disabled:bg-[#f5f5f5] disabled:text-[#999] disabled:hover:border-[#ccc]",
              current ? "text-[#222]" : "text-[#767676]"
            )}
          >
            <option value="" disabled>
              {placeholder ?? title}
            </option>
            {values.map((v) => (
              <option key={v.value_id} value={v.value} className={isOff(v) ? "text-[#999]" : "text-[#222]"}>
                {text(v)}
                {isOff(v) ? ` (${t("unavailable")})` : ""}
              </option>
            ))}
          </select>
          <CaretDownIcon
            aria-hidden
            size={16}
            weight="bold"
            className="pointer-events-none absolute right-[14px] top-1/2 -translate-y-1/2 text-[#555] peer-hover:text-[#222] peer-focus:text-[#353c4e] peer-disabled:text-[#bbb]"
          />
        </div>
      </div>
    )
  }

  const max = display.max_on_page
  const hidden = !expanded && values.length > max
  // Keep the chosen value visible even when it sits past the limit
  const shown = hidden
    ? values.filter((v, i) => i < max || v.value === current)
    : values

  const more = hidden ? (
    <button
      type="button"
      onClick={() => setExpanded(true)}
      className="self-start text-[13px] leading-[15px] text-[#ff9a3c] underline decoration-[0.75px]"
    >
      {t("showAll", { count: values.length })}
    </button>
  ) : expanded && values.length > max ? (
    <button
      type="button"
      onClick={() => setExpanded(false)}
      className="self-start text-[13px] leading-[15px] text-[#ff9a3c] underline decoration-[0.75px]"
    >
      {t("showLess")}
    </button>
  ) : null

  if (display.mode === "button" || !values.every((v) => isVisualSwatch(v.swatch))) {
    return (
      <div className="flex flex-col gap-y-[6px]">
        {label}
        <div className="flex flex-wrap gap-2" data-testid={dataTestId}>
          {shown.map((v) => {
            const active = v.value === current
            return (
              <button
                key={v.value_id}
                type="button"
                onClick={() => choose(v)}
                title={name(v)}
                aria-pressed={active}
                disabled={disabled}
                data-testid="option-button"
                className={clx(
                  "relative min-w-11 rounded-[4px] border px-3 py-2 text-[14px] leading-[20px] text-[#222] transition-colors",
                  active ? "border-[#353c4e] bg-[#353c4e] text-white" : "border-[#ccc] bg-white hover:border-[#888]",
                  isOff(v) && !active && "text-[#999] line-through"
                )}
              >
                {text(v)}
              </button>
            )
          })}
        </div>
        {more}
      </div>
    )
  }

  // Picture tiles are 60px squares; colours are small dots (below)
  const photo = values.some((v) => v.swatch?.type === "image")

  if (!photo) {
    // As on hecten.com: a 38px colour dot inside a thin light ring with a
    // 3px white gap; the chosen one gets a dark ring. Rings are box-shadows
    // so choosing doesn't move anything.
    const dot = display.shape === "square" ? "rounded-[3px]" : "rounded-full"
    return (
      <div className="flex flex-col gap-y-[8px]">
        {label}
        <div className="flex flex-wrap gap-[10px] p-[2px]" data-testid={dataTestId}>
          {shown.map((v) => {
            const active = v.value === current
            const off = isOff(v)
            return (
              <button
                key={v.value_id}
                type="button"
                onClick={() => choose(v)}
                title={off ? `${name(v)} (${t("unavailable")})` : name(v)}
                aria-label={off ? `${name(v)} (${t("unavailable")})` : name(v)}
                aria-pressed={active}
                disabled={disabled}
                data-testid="option-button"
                className={clx(
                  "relative w-[44px] h-[44px] p-0 bg-white transition-shadow disabled:cursor-not-allowed",
                  dot,
                  active
                    ? "shadow-[0_0_0_2px_#353c4e]"
                    : "shadow-[0_0_0_1px_#cfcfcf] hover:shadow-[0_0_0_1px_#888]",
                  off && "opacity-60"
                )}
              >
                <span className={clx("absolute inset-[3px] overflow-hidden", dot)}>
                  {v.swatch && <SwatchFill swatch={v.swatch} sizes="38px" />}
                  {off && <SwatchCross />}
                </span>
              </button>
            )
          })}
        </div>
        {more}
      </div>
    )
  }
  const size = photo ? "w-[60px] h-[60px]" : "w-[36px] h-[36px]"
  const round = display.shape === "circle" && !photo ? "rounded-full before:rounded-full overflow-hidden" : ""

  return (
    <div className="flex flex-col gap-y-[6px]">
      {label}
      <div className="flex flex-wrap gap-[5px]" data-testid={dataTestId}>
        {shown.map((v) => {
          const active = v.value === current
          const off = isOff(v)
          return (
            <button
              key={v.value_id}
              type="button"
              onClick={() => choose(v)}
              title={off ? `${name(v)} (${t("unavailable")})` : name(v)}
              aria-label={off ? `${name(v)} (${t("unavailable")})` : name(v)}
              aria-pressed={active}
              disabled={disabled}
              data-testid="option-button"
              className={clx(
                // As on hecten.com: tiles on light grey with a 1px #ccc frame
                // drawn over the picture; the selected one turns dark
                "relative p-0 bg-[#f0f0f0] disabled:cursor-not-allowed",
                size,
                round,
                "before:content-[''] before:absolute before:inset-0 before:z-[1] before:border before:pointer-events-none before:transition-colors",
                active
                  ? "before:border-[#353c4e] before:border-2"
                  : "before:border-[#ccc] hover:before:border-[#888]",
                off && "opacity-60"
              )}
            >
              {v.swatch && (
                <SwatchFill swatch={v.swatch} sizes={photo ? "60px" : "36px"} imageClassName="p-[2px]" />
              )}
              {off && <SwatchCross />}
            </button>
          )
        })}
      </div>
      {more}
    </div>
  )
}
