"use client"

/**
 * PortoListbox — компактний dropdown-компонент хлібних крихт (заміна
 * нативного <select>). Нативний select завжди мав ширину під
 * НАЙДОВШИЙ варіант зі списку опцій (так влаштовані браузери) — звідси
 * й були розтягнуті рамки. Тут кнопка сама по собі — звичайний <button>,
 * тож вона природно стискається під ширину вибраного тексту.
 */

import { Listbox, Transition } from "@headlessui/react"
import { ChevronDown } from "@medusajs/icons"
import { clx } from "@medusajs/ui"
import { Fragment } from "react"

export type PortoOption = {
  value: string
  label: string
  swatch?: string // hex-колір для кружечка зразка (напр. для фільтра кольорів)
}

export default function PortoListbox({
  value,
  onChange,
  isActive,
  options,
}: {
  value: string
  onChange: (value: string) => void
  isActive: boolean
  options: PortoOption[]
}) {
  const selected = options.find((o) => o.value === value) || options[0]

  return (
    <Listbox value={value} onChange={onChange}>
      <div className="relative inline-block">
        <Listbox.Button
          className={clx(
            "inline-flex items-center gap-1.5 bg-white border rounded-md pl-3 pr-2.5 py-1.5 text-[15px] cursor-pointer whitespace-nowrap",
            "focus:outline-none focus:ring-1 focus:ring-[#0155b5] focus:border-[#0155b5]",
            "transition-colors hover:border-[#0155b5]",
            isActive
              ? "border-gray-300 text-gray-900 font-semibold"
              : "border-gray-200 text-gray-700 font-medium"
          )}
        >
          {selected?.swatch && (
            <span
              className="w-3 h-3 rounded-full border border-black/10 shrink-0"
              style={{ backgroundColor: selected.swatch }}
            />
          )}
          <span>{selected?.label}</span>
          <ChevronDown className="w-3.5 h-3.5 text-gray-400 shrink-0" />
        </Listbox.Button>

        <Transition
          as={Fragment}
          enter="transition ease-out duration-150"
          enterFrom="opacity-0 translate-y-1"
          enterTo="opacity-100 translate-y-0"
          leave="transition ease-in duration-100"
          leaveFrom="opacity-100 translate-y-0"
          leaveTo="opacity-0 translate-y-1"
        >
          <Listbox.Options className="absolute z-50 mt-1 min-w-full w-max bg-white border border-gray-200 rounded-md shadow-lg py-1 max-h-72 overflow-auto focus:outline-none">
            {options.map((opt) => (
              <Listbox.Option key={opt.value} value={opt.value} as={Fragment}>
                {({ active, selected: isSel }) => (
                  <li
                    className={clx(
                      "flex items-center gap-2 px-3 py-1.5 text-[14px] whitespace-nowrap cursor-pointer",
                      active ? "bg-[#0155b5]/10 text-[#0155b5]" : "text-gray-700",
                      isSel && "font-semibold"
                    )}
                  >
                    {opt.swatch && (
                      <span
                        className="w-3 h-3 rounded-full border border-black/10 shrink-0"
                        style={{ backgroundColor: opt.swatch }}
                      />
                    )}
                    {opt.label}
                  </li>
                )}
              </Listbox.Option>
            ))}
          </Listbox.Options>
        </Transition>
      </div>
    </Listbox>
  )
}
