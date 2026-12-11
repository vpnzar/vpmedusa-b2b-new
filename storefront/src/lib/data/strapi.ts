"use server"

const STRAPI_URL   = process.env.STRAPI_URL || "http://localhost:1337"
const STRAPI_TOKEN = process.env.STRAPI_API_TOKEN || ""

export type StrapiCategory = {
  id: number
  documentId: string
  name: string
  slug: string
  imageUrl: string | null
  parent: { name: string; slug: string } | null
  children: { name: string; slug: string }[]
}

export type StrapiProductContent = {
  sku: string
  name: string
  short_description: string | null
  description: string | null
  brand: string | null
  series: string | null
  color: string | null
  ip_protection: string | null
  product_type: string | null
  imageUrl: string | null
  categories: { name: string; slug: string }[]
}

function mapStrapiImage(main_image: any): string | null {
  return main_image?.url || null
}

function mapStrapiProduct(item: any): StrapiProductContent {
  return {
    sku: item.sku,
    name: item.name,
    short_description: item.short_description || null,
    description: item.description || null,
    brand: item.brand || null,
    series: item.series || null,
    color: item.color || null,
    ip_protection: item.ip_protection || null,
    product_type: item.product_type || null,
    imageUrl: mapStrapiImage(item.main_image),
    categories: (item.categories || []).map((c: any) => ({
      name: c.name,
      slug: c.slug || "",
    })),
  }
}

async function strapiFetch(path: string) {
  try {
    const res = await fetch(`${STRAPI_URL}/api${path}`, {
      headers: {
        Authorization: `Bearer ${STRAPI_TOKEN}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
    })
    if (!res.ok) return null
    return await res.json()
  } catch {
    return null
  }
}

// ─── CATEGORIES ──────────────────────────────────────────────────────────────

/**
 * Отримати всі категорії з деревом (parent + children).
 *
 * ТИМЧАСОВО: populate=image прибрано — поле "image" додане в схему,
 * але Strapi-контейнер ще не перезапущений і не бачить його, через що
 * populate=image валив запит з 400 і категорії зникали ВСЮДИ (сайдбар,
 * крихти). Як тільки перезапустиш Strapi (docker compose restart strapi),
 * поверни "&populate=image" в обидва запити нижче — і фото серій в
 * каруселі почнуть підтягуватись.
 */
export const getStrapiCategories = async (): Promise<StrapiCategory[]> => {
  const data = await strapiFetch(
    "/categories?populate=parent&populate=children&pagination[pageSize]=100"
  )
  return (data?.data || []).map((c: any) => ({
    id: c.id,
    documentId: c.documentId,
    name: c.name,
    slug: c.slug || "",
    imageUrl: mapStrapiImage(c.image),
    parent: c.parent ? { name: c.parent.name, slug: c.parent.slug || "" } : null,
    children: (c.children || []).map((ch: any) => ({
      name: ch.name,
      slug: ch.slug || "",
    })),
  }))
}

/**
 * Отримати категорію за slug
 * ТИМЧАСОВО: populate=image прибрано, див. коментар вище.
 */
export const getStrapiCategoryBySlug = async (
  slug: string
): Promise<StrapiCategory | null> => {
  const data = await strapiFetch(
    `/categories?filters[slug][$eq]=${encodeURIComponent(slug)}&populate=parent&populate=children`
  )
  const item = data?.data?.[0]
  if (!item) return null
  return {
    id: item.id,
    documentId: item.documentId,
    name: item.name,
    slug: item.slug || "",
    imageUrl: mapStrapiImage(item.image),
    parent: item.parent ? { name: item.parent.name, slug: item.parent.slug || "" } : null,
    children: (item.children || []).map((ch: any) => ({
      name: ch.name,
      slug: ch.slug || "",
    })),
  }
}

/**
 * Отримати SKU всіх товарів в категорії за slug (тільки пряма прив'язка, без нащадків)
 *
 * ВАЖЛИВО: фільтрація ТА populate товару по полю "categories" (це owning-сторона
 * manyToMany з inversedBy) у цій версії Strapi 5 не працює — фільтр падає з помилкою
 * "Invalid key categories", а populate=categories на /products мовчки повертає
 * товар БЕЗ поля categories взагалі (підтверджено прямими запитами до API).
 * Натомість фільтрація/populate у зворотньому напрямку (categories -> products,
 * mappedBy-сторона) працює штатно. Тому всюди йдемо через категорію, а не товар.
 */
export const getStrapiProductSkusByCategory = async (
  slug: string
): Promise<string[]> => {
  const data = await strapiFetch(
    `/categories?filters[slug][$eq]=${encodeURIComponent(slug)}&populate[products][fields][0]=sku&pagination[pageSize]=1`
  )
  const cat = data?.data?.[0]
  const skus = (cat?.products || []).map((p: any) => p.sku).filter(Boolean)
  return Array.from(new Set(skus))
}

/**
 * Знаходить slug категорії, до якої прив'язаний товар з даним SKU —
 * зворотній пошук через усі категорії (бо populate/filter з боку товару
 * не працює, див. коментар вище). Використовується для хлібних крихт
 * і лівого сайдбару на картці товару.
 */
export const getCategorySlugForSku = async (sku: string): Promise<string | null> => {
  if (!sku) return null
  const data = await strapiFetch(
    `/categories?populate[products][fields][0]=sku&pagination[pageSize]=100`
  )
  for (const cat of data?.data || []) {
    const skus = (cat.products || []).map((p: any) => p.sku)
    if (skus.includes(sku)) return cat.slug || null
  }
  return null
}

/**
 * Збирає slug цієї категорії + УСІХ її нащадків (рекурсивно, будь-яка глибина)
 */
function collectDescendantSlugs(slug: string, bySlug: Map<string, StrapiCategory>): string[] {
  const node = bySlug.get(slug)
  if (!node) return [slug]
  const childSlugs = node.children.flatMap((ch) => collectDescendantSlugs(ch.slug, bySlug))
  return [slug, ...childSlugs]
}

/**
 * Отримати SKU товарів цієї категорії ТА ВСІХ її підкатегорій (рекурсивно).
 * Використовується для верхніх рівнів дерева (напр. "Електротовари"),
 * щоб одразу показати ВСІ товари з усіх вкладених підкатегорій
 * (бренд, серія, тип тощо), а не тільки ті, що прямо помічені в цю категорію.
 *
 * Так само, як і getStrapiProductSkusByCategory, йде через категорії
 * (categories -> products), а не через фільтр товару по "categories".
 */
export const getStrapiProductSkusByCategoryTree = async (
  slug: string,
  allCategories: StrapiCategory[]
): Promise<string[]> => {
  const bySlug = new Map(allCategories.map((c) => [c.slug, c]))
  const slugs = Array.from(new Set(collectDescendantSlugs(slug, bySlug)))

  const filters = slugs
    .map((s, i) => `filters[slug][$in][${i}]=${encodeURIComponent(s)}`)
    .join("&")

  const data = await strapiFetch(
    `/categories?${filters}&populate[products][fields][0]=sku&pagination[pageSize]=100`
  )
  const skus = (data?.data || []).flatMap((c: any) =>
    (c.products || []).map((p: any) => p.sku)
  )
  return Array.from(new Set(skus.filter(Boolean)))
}

// ─── PRODUCTS ─────────────────────────────────────────────────────────────────

export const getStrapiProductBySku = async (
  sku: string
): Promise<StrapiProductContent | null> => {
  if (!sku) return null
  const data = await strapiFetch(
    `/products?filters[sku][$eq]=${encodeURIComponent(sku)}&populate=main_image&populate=categories`
  )
  const item = data?.data?.[0]
  if (!item) return null
  return mapStrapiProduct(item)
}

export const getStrapiProductsBySkus = async (
  skus: string[]
): Promise<Record<string, StrapiProductContent>> => {
  if (!skus.length) return {}
  const filters = skus
    .map((sku, i) => `filters[sku][$in][${i}]=${encodeURIComponent(sku)}`)
    .join("&")
  const data = await strapiFetch(
    `/products?${filters}&populate=main_image&populate=categories&pagination[pageSize]=${skus.length}`
  )
  const map: Record<string, StrapiProductContent> = {}
  for (const item of data?.data || []) {
    map[item.sku] = mapStrapiProduct(item)
  }
  return map
}

export const enrichProductWithStrapi = async <T extends { variants?: { sku?: string | null }[] }>(
  product: T
): Promise<T & { strapiContent: StrapiProductContent | null }> => {
  const sku = product.variants?.[0]?.sku
  const strapiContent = sku ? await getStrapiProductBySku(sku) : null
  return { ...product, strapiContent }
}

export const enrichProductsWithStrapi = async <T extends { variants?: { sku?: string | null }[] }>(
  products: T[]
): Promise<(T & { strapiContent: StrapiProductContent | null })[]> => {
  const skus = products
    .map((p) => p.variants?.[0]?.sku)
    .filter((s): s is string => !!s)
  const strapiMap = await getStrapiProductsBySkus(skus)
  return products.map((p) => {
    const sku = p.variants?.[0]?.sku
    return { ...p, strapiContent: (sku && strapiMap[sku]) || null }
  })
}
