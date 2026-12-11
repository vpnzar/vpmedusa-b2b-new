"use client"

import { ChevronDown } from "@medusajs/icons"
import { clx } from "@medusajs/ui"
import React from "react"

/**
 * PortoSelect — нативний <select> у стилі Porto (custom-select-1 / form-select):
 * біла рамка, свій SVG-шеврон замість браузерного, без нативної стрілки.
 * Використовується в хлібних крихтах (каталог і картка товару).
 *
 * Примітка: нативний <select> без обмеження ширини авто-розтягується під
 * НАЙДОВШИЙ <option> у списку (навіть якщо вибраний варіант короткий) —
 * тому явно обмежуємо max-width і обрізаємо текст трьома крапками.
 */
export default function PortoSelect({
  value,
  onChange,
  isActive,
  children,
}: {
  value: string
  onChange: (value: string) => void
  isActive: boolean
  children: React.ReactNode
}) {
  return (
    <div className="relative inline-block max-w-[220px]">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={clx(
          "appearance-none bg-white border rounded-md pl-3.5 pr-9 py-2 text-[15px] cursor-pointer",
          "w-full max-w-[220px] truncate",
          "focus:outline-none focus:ring-1 focus:ring-[#0155b5] focus:border-[#0155b5]",
          "transition-colors hover:border-[#0155b5]",
          isActive
            ? "border-gray-300 text-gray-900 font-semibold"
            : "border-gray-200 text-gray-700 font-medium"
        )}
      >
        {children}
      </select>
      <ChevronDown className="w-3.5 h-3.5 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400" />
    </div>
  )
}
