import type { StrapiProductContent } from "@lib/data/strapi"

// ─── ФІЛЬТРИ (ФАСЕТИ) ────────────────────────────────────────────────────────
// Винесено з lib/data/strapi.ts окремо, бо той файл має "use server" —
// а Next.js вимагає, щоб УСІ експорти з "use server"-файлу були async
// Server Actions. Ці ж функції — чисті синхронні утиліти, їм там не місце.

export type FacetDimension = "type" | "series" | "brand" | "color" | "ip_protection"

export type FacetOption = { value: string; count: number }

export type CategoryFacets = Record<FacetDimension, FacetOption[]>

const FACET_DIMENSIONS: FacetDimension[] = ["type", "series", "brand", "color", "ip_protection"]

/**
 * "Тип виробу" (Розетка / Вимикач / Рамка / ...): пріоритетно беремо
 * реальне поле product_type зі Strapi (Schneider-параметр "Тип виробу
 * або компоненту", або наш regex-розбір назви для BAS — див.
 * medusa-loader/helpers.js extractProductType). Якщо поле порожнє
 * (старі, ще не пересинхронізовані товари) — резервний евристичний
 * розбір за префіксом назви, як тимчасовий фолбек.
 */
const TYPE_KEYWORDS: [RegExp, string][] = [
  [/^дв[ао]клавіш\w*\s+вимикач|^вимикач|^вим\.?\s|^однокл\w*\s+вимикач|^кнопков\w+\s+вимикач/i, "Вимикач"],
  [/^перемикач/i, "Перемикач"],
  [/^розетк/i, "Розетка"],
  [/^рамк/i, "Рамка"],
  [/^накладк/i, "Накладка"],
  [/^заглушк/i, "Заглушка"],
  [/^диммер|^димер/i, "Диммер"],
  [/^термостат|^регулятор\s+темп/i, "Термостат"],
  [/^датчик/i, "Датчик руху"],
  [/^зарядн\w+\s+пристрій|^usb[\s-]?зарядк/i, "USB-зарядка"],
  [/^кнопков\w+\s+вимикач|дзвінок/i, "Кнопковий вимикач (дзвінок)"],
  [/^модуль/i, "Модуль"],
]

export function detectProductType(name: string | null | undefined): string | null {
  if (!name) return null
  for (const [re, label] of TYPE_KEYWORDS) {
    if (re.test(name.trim())) return label
  }
  return null
}

function resolveType(content: StrapiProductContent): string | null {
  return content.product_type || detectProductType(content.name)
}

/**
 * Рахує кількість товарів на кожне значення по кожному виміру (Тип/Серія/
 * Бренд/Колір/Ступінь захисту) для повного набору skus категорії (ДО
 * фільтрації) — так лічильники завжди показують "скільки товарів
 * додасться", а не "скільки залишилось після інших фільтрів".
 */
export function computeCategoryFacets(
  skus: string[],
  strapiMap: Record<string, StrapiProductContent>
): CategoryFacets {
  const counters: Record<FacetDimension, Map<string, number>> = {
    type: new Map(),
    series: new Map(),
    brand: new Map(),
    color: new Map(),
    ip_protection: new Map(),
  }

  for (const sku of skus) {
    const content = strapiMap[sku]
    if (!content) continue

    const values: Record<FacetDimension, string | null> = {
      type: resolveType(content),
      series: content.series,
      brand: content.brand,
      color: content.color,
      ip_protection: content.ip_protection,
    }

    for (const dim of FACET_DIMENSIONS) {
      const value = values[dim]
      if (!value) continue
      counters[dim].set(value, (counters[dim].get(value) || 0) + 1)
    }
  }

  const toSorted = (map: Map<string, number>): FacetOption[] =>
    Array.from(map.entries())
      .map(([value, count]) => ({ value, count }))
      .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value, "uk"))

  return {
    type: toSorted(counters.type),
    series: toSorted(counters.series),
    brand: toSorted(counters.brand),
    color: toSorted(counters.color),
    ip_protection: toSorted(counters.ip_protection),
  }
}

/**
 * Звужує список skus за обраними значеннями фільтрів.
 * Всередині виміру — OR (будь-яке з обраних значень підходить),
 * між вимірами — AND (товар має відповідати всім активним вимірам).
 */
export function filterSkusByFacets(
  skus: string[],
  strapiMap: Record<string, StrapiProductContent>,
  activeFilters: Partial<Record<FacetDimension, string[]>>
): string[] {
  const dims = FACET_DIMENSIONS.filter(
    (d) => activeFilters[d] && activeFilters[d]!.length > 0
  )
  if (dims.length === 0) return skus

  return skus.filter((sku) => {
    const content = strapiMap[sku]
    if (!content) return false

    const values: Record<FacetDimension, string | null> = {
      type: resolveType(content),
      series: content.series,
      brand: content.brand,
      color: content.color,
      ip_protection: content.ip_protection,
    }

    return dims.every((dim) => {
      const value = values[dim]
      return value ? activeFilters[dim]!.includes(value) : false
    })
  })
}
