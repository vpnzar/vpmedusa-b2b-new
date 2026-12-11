"use client"

import { useOffer } from "@lib/context/offer-context"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { convertToLocale } from "@lib/util/money"

export default function OfferBar() {
  const { count, total, items } = useOffer()

  if (count === 0) return null

  const currency = Object.values(items)[0]?.currency || "uah"

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 bg-ui-bg-base border-t border-ui-border-base shadow-[0_-2px_10px_rgba(0,0,0,0.08)]">
      <div className="content-container flex items-center justify-between py-2.5 gap-x-4">
        <div className="flex items-center gap-x-3 min-w-0">
          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-blue-600 text-white text-[11px] font-bold shrink-0">
            {count}
          </span>
          <span className="text-[13px] text-ui-fg-subtle truncate">
            Обрано позицій: <strong className="text-ui-fg-base">{count}</strong>
            {"  ·  "}
            Разом: <strong className="text-ui-fg-base">
              {convertToLocale({ amount: total, currency_code: currency })}
            </strong>
          </span>
        </div>
        <LocalizedClientLink
          href="/offer"
          className="shrink-0 bg-blue-700 hover:bg-blue-800 text-white text-[13px] font-semibold uppercase px-4 py-2 rounded-sm transition-colors whitespace-nowrap"
        >
          Сформувати КП
        </LocalizedClientLink>
      </div>
    </div>
  )
}
