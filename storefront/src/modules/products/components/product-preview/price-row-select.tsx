"use client"

import { useOffer } from "@lib/context/offer-context"

export default function PriceRowSelect({
  id,
  sku,
  title,
  price,
  currency,
}: {
  id: string
  sku: string
  title: string
  price: number
  currency: string
}) {
  const { isSelected, getQty, toggle, setQty } = useOffer()
  const selected = isSelected(sku)
  const qty = getQty(sku)

  // Важливо: НЕ викликаємо preventDefault тут — клік по <label> навколо
  // чекбокса сам делегує клік на <input>, і preventDefault() на цій події
  // іноді скасовував саме це перемикання (звідси й був глюк "не відмічається").
  // stopPropagation достатньо, щоб клік не поліз кудись вище.
  const stopBubble = (e: React.SyntheticEvent) => {
    e.stopPropagation()
  }

  return (
    <div className="flex items-center gap-x-2 shrink-0" onClick={stopBubble}>
      {/* Кількість — щільний степер у стилі Porto */}
      <div
        className={`flex items-center border rounded-sm overflow-hidden h-7 transition-opacity ${
          selected ? "border-ui-border-base opacity-100" : "border-ui-border-base opacity-40 pointer-events-none"
        }`}
      >
        <button
          type="button"
          aria-label="Зменшити кількість"
          className="w-6 h-full flex items-center justify-center text-[12px] text-ui-fg-subtle hover:bg-gray-100 hover:text-blue-700"
          onClick={(e) => {
            stopBubble(e)
            setQty(sku, qty - 1)
          }}
        >
          −
        </button>
        <input
          type="number"
          min={1}
          value={qty}
          onClick={stopBubble}
          onChange={(e) => setQty(sku, Number(e.target.value))}
          className="w-9 h-full text-center text-[12px] border-x border-ui-border-base focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
        />
        <button
          type="button"
          aria-label="Збільшити кількість"
          className="w-6 h-full flex items-center justify-center text-[12px] text-ui-fg-subtle hover:bg-gray-100 hover:text-blue-700"
          onClick={(e) => {
            stopBubble(e)
            setQty(sku, qty + 1)
          }}
        >
          +
        </button>
      </div>

      {/* Чекбокс вибору позиції для КП */}
      <label className="flex items-center justify-center w-7 h-7 cursor-pointer">
        <input
          type="checkbox"
          checked={selected}
          onChange={(e) => {
            e.stopPropagation()
            toggle({ id, sku, title, price, currency }, e.target.checked)
          }}
          className="w-4 h-4 accent-blue-600 cursor-pointer"
        />
      </label>
    </div>
  )
}
