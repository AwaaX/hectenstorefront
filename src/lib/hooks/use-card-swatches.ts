"use client"

import { useEffect, useState } from "react"
import { useLocale } from "next-intl"

import { getSwatches } from "@lib/data/swatches"
import type { StoreSwatchOption } from "types/swatches"

/**
 * The card swatches of one product (its card option, limited, with `more`).
 *
 * Every card on screen asks for its own product, and the requests of one
 * render are sent together: a grid of 24 cards costs one small call. Results
 * are kept per locale for the session.
 *
 * null = the backend shows no swatches on this card; undefined = no answer
 * (still loading, or a backend without the swatch module): the card keeps
 * its own swatches drawn from variant images.
 */
type Entry = Promise<StoreSwatchOption | null | undefined>

const cache = new Map<string, Entry>()
let queue: { key: string; id: string; locale: string; resolve: (o: StoreSwatchOption | null | undefined) => void }[] = []
let timer: ReturnType<typeof setTimeout> | null = null

const flush = async () => {
  timer = null
  const batch = queue
  queue = []
  const byLocale = new Map<string, typeof batch>()
  for (const q of batch) byLocale.set(q.locale, [...(byLocale.get(q.locale) ?? []), q])
  for (const items of byLocale.values()) {
    for (let i = 0; i < items.length; i += 100) {
      const chunk = items.slice(i, i + 100)
      const products = await getSwatches(
        chunk.map((q) => q.id),
        "card"
      ).catch(() => [])
      const byId = new Map(products.map((p) => [p.product_id, p.options[0] ?? null]))
      for (const q of chunk) q.resolve(byId.has(q.id) ? byId.get(q.id) ?? null : undefined)
    }
  }
}

const request = (id: string, locale: string): Entry => {
  const key = `${locale}:${id}`
  const cached = cache.get(key)
  if (cached) return cached
  const entry: Entry = new Promise((resolve) => {
    queue.push({ key, id, locale, resolve })
    if (!timer) timer = setTimeout(flush, 15)
  })
  cache.set(key, entry)
  return entry
}

export const useCardSwatches = (productId: string | undefined) => {
  const locale = useLocale()
  const [option, setOption] = useState<StoreSwatchOption | null | undefined>(undefined)
  useEffect(() => {
    if (!productId) return
    let live = true
    request(productId, locale).then((o) => live && setOption(o))
    return () => {
      live = false
    }
  }, [productId, locale])
  return option
}
