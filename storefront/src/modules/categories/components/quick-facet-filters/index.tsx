"use client"

/**
 * QuickFacetFilters — каскадні дропдауни одразу під хлібними крихтами:
 * "Тип виробу" (Розетка / Вимикач / Рамка ...) і "Колір" (з кружечком-зразком
 * кольору прямо в списку). Вибір одразу фільтрує список товарів нижче
 * (пише в URL ті самі параметри type=/color=, що розуміє й бічна панель
 * "Фільтри" — обидва UI працюють з тим самим станом, не конфліктують).
 */

import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import type { FacetOption } from "@lib/util/facets"
import { getColorHex, needsSwatchBorder } from "@lib/util/color-swatch"

type Props = {
  typeOptions: FacetOption[]
  colorOptions: FacetOption[]
}

function useClickOutside(onOutside: () => void) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onOutside()
    }
    document.addEventListener("mousedown", handler)
    return () => document.removeEventListener("mousedown", handler)
  }, [onOutside])
  return ref
}

function DropdownShell({
  label,
  value,
  onClear,
  children,
}: {
  label: string
  value: string | null
  onClear: () => void
  children: (close: () => void) => React.ReactNode
}) {
  const [open, setOpen] = useState(false)
  const ref = useClickOutside(() => setOpen(false))

  return (
    <div className="relative inline-block" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-x-2 bg-white border border-gray-200 hover:border-[#0155b5] rounded-md pl-3.5 pr-3 py-2 text-[15px] text-gray-700 font-medium transition-colors"
      >
        <span>{value || label}</span>
        {value && (
          <span
            role="button"
            tabIndex={0}
            onClick={(e) => {
              e.stopPropagation()
              onClear()
            }}
            className="text-gray-400 hover:text-red-500 text-[13px] leading-none"
            aria-label={`Скинути ${label}`}
          >
            ×
          </span>
        )}
        <svg width="10" height="6" viewBox="0 0 10 6" className="text-gray-400 shrink-0">
          <path d="M1 1L5 5L9 1" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <div className="absolute z-30 mt-1 min-w-[220px] max-h-72 overflow-auto bg-white border border-gray-200 rounded-md shadow-lg py-1">
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  )
}

export default function QuickFacetFilters({ typeOptions, colorOptions }: Props) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const activeType = searchParams.get("type")
  const activeColor = searchParams.get("color")

  const setParam = (key: string, value: string | null) => {
    const params = new URLSearchParams(searchParams.toString())
    if (value) params.set(key, value)
    else params.delete(key)
    params.delete("page")
    router.push(`${pathname}?${params.toString()}`, { scroll: false })
  }

  if (typeOptions.length === 0 && colorOptions.length === 0) return null

  return (
    <div className="flex items-center gap-3 mb-6 flex-wrap">
      {typeOptions.length > 0 && (
        <DropdownShell label="Тип виробу" value={activeType} onClear={() => setParam("type", null)}>
          {(close) => (
            <>
              {typeOptions.map(({ value, count }) => (
                <button
                  key={value}
                  onClick={() => {
                    setParam("type", activeType === value ? null : value)
                    close()
                  }}
                  className={`w-full flex items-center justify-between gap-3 px-3.5 py-2 text-left text-[14px] hover:bg-gray-50 ${
                    activeType === value ? "text-[#0155b5] font-semibold bg-blue-50/60" : "text-gray-700"
                  }`}
                >
                  <span className="truncate">{value}</span>
                  <span className="text-xs text-gray-400 shrink-0">{count}</span>
                </button>
              ))}
            </>
          )}
        </DropdownShell>
      )}

      {colorOptions.length > 0 && (
        <DropdownShell label="Колір" value={activeColor} onClear={() => setParam("color", null)}>
          {(close) => (
            <>
              {colorOptions.map(({ value, count }) => (
                <button
                  key={value}
                  onClick={() => {
                    setParam("color", activeColor === value ? null : value)
                    close()
                  }}
                  className={`w-full flex items-center justify-between gap-3 px-3.5 py-2 text-left text-[14px] hover:bg-gray-50 ${
                    activeColor === value ? "text-[#0155b5] font-semibold bg-blue-50/60" : "text-gray-700"
                  }`}
                >
                  <span className="flex items-center gap-x-2 min-w-0 truncate">
                    <span
                      className={`w-4 h-4 rounded-full shrink-0 ${needsSwatchBorder(value) ? "border border-gray-300" : ""}`}
                      style={{ backgroundColor: getColorHex(value) }}
                    />
                    <span className="truncate">{value}</span>
                  </span>
                  <span className="text-xs text-gray-400 shrink-0">{count}</span>
                </button>
              ))}
            </>
          )}
        </DropdownShell>
      )}
    </div>
  )
}
