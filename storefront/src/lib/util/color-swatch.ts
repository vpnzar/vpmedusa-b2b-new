/**
 * Мапа "назва кольору укр." -> hex, для кружечка-зразка в дропдауні кольору.
 * Якщо назви нема в мапі — показуємо нейтрально-сірий кружечок (краще так,
 * ніж зовсім без кольору чи неправильний колір).
 */
const COLOR_HEX: Record<string, string> = {
  "білий": "#ffffff",
  "чорний": "#1a1a1a",
  "антрацит": "#3b3f42",
  "бронза": "#7a5230",
  "кремовий": "#f2e8d5",
  "алюміній": "#b8bcc2",
  "нержавіюча сталь": "#c7cbd1",
  "сталь": "#c7cbd1",
  "шампань": "#d9c9a3",
  "срібний": "#c7cbd1",
  "золотий": "#cda434",
  "графіт": "#4a4d52",
  "сірий": "#9aa0a6",
  "коричневий": "#6b4226",
  "синій": "#2b5faa",
  "червоний": "#c0392b",
  "зелений": "#3f8a52",
}

export function getColorHex(name: string): string {
  return COLOR_HEX[name.trim().toLowerCase()] || "#d1d5db"
}

/** Кольори, для яких білий кружечок треба обвести рамкою, щоб не губився на білому фоні */
export function needsSwatchBorder(name: string): boolean {
  const hex = getColorHex(name).toLowerCase()
  return hex === "#ffffff" || hex === "#f2e8d5"
}
