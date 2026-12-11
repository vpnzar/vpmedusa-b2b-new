"use client"

import { createContext, useContext, useEffect, useMemo, useState, useCallback } from "react"

export type OfferItem = {
  id: string          // product id
  sku: string
  title: string
  price: number        // ціна за одиницю (calculated_amount на момент вибору)
  currency: string
  qty: number
}

type OfferContextValue = {
  items: Record<string, OfferItem>   // ключ — sku
  count: number
  total: number
  isSelected: (sku: string) => boolean
  getQty: (sku: string) => number
  toggle: (item: Omit<OfferItem, "qty">, checked: boolean) => void
  setQty: (sku: string, qty: number) => void
  remove: (sku: string) => void
  clear: () => void
}

const OfferContext = createContext<OfferContextValue | null>(null)

const STORAGE_KEY = "vpstore_offer_items_v1"

export function OfferProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<Record<string, OfferItem>>({})
  const [hydrated, setHydrated] = useState(false)

  // Читаємо збережений вибір з localStorage лише на клієнті, після монтування
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY)
      if (raw) setItems(JSON.parse(raw))
    } catch {
      /* ігноруємо биту чи відсутню сесію */
    }
    setHydrated(true)
  }, [])

  useEffect(() => {
    if (!hydrated) return
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
    } catch {
      /* сховище недоступне — просто не зберігаємо між сесіями */
    }
  }, [items, hydrated])

  const toggle = useCallback((item: Omit<OfferItem, "qty">, checked: boolean) => {
    setItems((prev) => {
      const next = { ...prev }
      if (checked) {
        next[item.sku] = { ...item, qty: next[item.sku]?.qty || 1 }
      } else {
        delete next[item.sku]
      }
      return next
    })
  }, [])

  const setQty = useCallback((sku: string, qty: number) => {
    setItems((prev) => {
      if (!prev[sku]) return prev
      const safeQty = Math.max(1, Math.floor(qty) || 1)
      return { ...prev, [sku]: { ...prev[sku], qty: safeQty } }
    })
  }, [])

  const remove = useCallback((sku: string) => {
    setItems((prev) => {
      const next = { ...prev }
      delete next[sku]
      return next
    })
  }, [])

  const clear = useCallback(() => setItems({}), [])

  const isSelected = useCallback((sku: string) => Boolean(items[sku]), [items])
  const getQty = useCallback((sku: string) => items[sku]?.qty || 1, [items])

  const { count, total } = useMemo(() => {
    const list = Object.values(items)
    return {
      count: list.length,
      total: list.reduce((sum, i) => sum + i.price * i.qty, 0),
    }
  }, [items])

  const value: OfferContextValue = {
    items,
    count,
    total,
    isSelected,
    getQty,
    toggle,
    setQty,
    remove,
    clear,
  }

  return <OfferContext.Provider value={value}>{children}</OfferContext.Provider>
}

export function useOffer() {
  const ctx = useContext(OfferContext)
  if (!ctx) {
    throw new Error("useOffer має використовуватись всередині <OfferProvider>")
  }
  return ctx
}
