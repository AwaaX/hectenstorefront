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

import { HttpTypes } from "@medusajs/types"
import { clx } from "@medusajs/ui"
import React from "react"
import Image from "next/image"

import { onlyUnique } from "@lib/util/only-unique"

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
  "data-testid": dataTestId,
  disabled,
}) => {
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
        {current ? (formatValue ? formatValue(current) : current) : placeholder}
      </span>
    </div>
  )

  if (swatchImages) {
    return (
      <div className="flex flex-col gap-y-[6px]">
        {label}
        <div className="flex flex-wrap gap-2" data-testid={dataTestId}>
          {filteredOptions.map((v) => {
            const text = formatValue ? formatValue(v) : v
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
                  "relative w-[60px] h-[60px] border border-transparent p-0 disabled:cursor-not-allowed",
                  // Selected: thin dark frame drawn over the image.
                  v === current &&
                    "before:content-[''] before:absolute before:inset-0 before:border before:border-[#353c4e] before:pointer-events-none"
                )}
              >
                <Image
                  src={swatchImages[v]}
                  alt=""
                  width={58}
                  height={58}
                  sizes="58px"
                  className="w-[58px] h-[58px] object-cover"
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
                    {formatValue ? formatValue(v) : v}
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
                  {formatValue ? formatValue(v) : v}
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
                {formatValue ? formatValue(v) : v}
              </button>
            )
          }
        })}
      </div>
    </div>
  )
}

export default OptionSelect
