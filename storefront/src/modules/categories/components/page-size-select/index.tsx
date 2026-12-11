"use client"

import { useRouter, usePathname, useSearchParams } from "next/navigation"

/**
 * PageSizeSelect — робочий вибір кількості товарів на сторінці (12/24/48).
 * Пише параметр `limit` в URL і скидає `page` на 1, щоб не залишитись
 * на неіснуючій сторінці після зміни розміру.
 */
export default function PageSizeSelect({ limit }: { limit: string | number }) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const params = new URLSearchParams(searchParams)
    params.set("limit", e.target.value)
    params.set("page", "1")
    router.push(`${pathname}?${params.toString()}`, { scroll: false })
  }

  return (
    <div className="hidden small:flex items-center gap-x-2">
      <span className="text-[10px] uppercase text-ui-fg-muted font-bold font-sans whitespace-nowrap">
        Показати:
      </span>
      <select
        value={String(limit)}
        onChange={handleChange}
        className="text-sm font-medium bg-transparent border-none focus:ring-0 cursor-pointer py-0 pr-6 outline-none"
      >
        <option value="12">12</option>
        <option value="24">24</option>
        <option value="48">48</option>
      </select>
    </div>
  )
}
