/**
 * stripSkuFromTitle — прибирає задвоєний артикул з кінця назви товару.
 *
 * У фіді назви часто мають вигляд:
 *   "Розетка комп'ютерна rj45 stp кат. 5е біла Asfora, EPH5000121"
 * а SKU вже показується окремою колонкою — тому дублікат у тексті зайвий.
 *
 * Прибирає патерн ", {sku}" з кінця рядка (незалежно від регістру),
 * а якщо збігу нема — повертає назву як є.
 */
export function stripSkuFromTitle(title: string, sku?: string | null): string {
  if (!title) return title
  if (!sku) return title

  const escaped = sku.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  const pattern = new RegExp(`\\s*,\\s*${escaped}\\s*$`, "i")

  return title.replace(pattern, "").trim()
}
