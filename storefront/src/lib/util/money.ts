import { isEmpty } from "./isEmpty"

type ConvertToLocaleParams = {
  amount: number
  currency_code: string
  minimumFractionDigits?: number
  maximumFractionDigits?: number
  locale?: string
}

// Символьні позначення валют у тому вигляді, як прийнято показувати
// в укр. інтернет-магазинах ("669.55 грн." замість стандартного "UAH 669.55")
const CURRENCY_SUFFIX: Record<string, string> = {
  uah: "грн.",
  eur: "€",
  usd: "$",
}

export const convertToLocale = ({
  amount,
  currency_code,
  minimumFractionDigits = 2,
  maximumFractionDigits = 2,
  locale = "uk-UA",
}: ConvertToLocaleParams) => {
  if (!currency_code || isEmpty(currency_code)) {
    return amount.toString()
  }

  const suffix = CURRENCY_SUFFIX[currency_code.toLowerCase()]

  if (suffix === "грн.") {
    // Власне форматування для гривні: "669.55 грн." (без коду валюти попереду)
    const formatted = new Intl.NumberFormat(locale, {
      minimumFractionDigits,
      maximumFractionDigits,
    }).format(amount)
    return `${formatted} ${suffix}`
  }

  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: currency_code,
    minimumFractionDigits,
    maximumFractionDigits,
  }).format(amount)
}
