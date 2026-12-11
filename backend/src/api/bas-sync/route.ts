import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules, ContainerRegistrationKeys } from "@medusajs/framework/utils"

async function getStrapiData(sku: string) {
  try {
    const safeArticle = sku.trim()
    // Strapi в Docker — звертаємось по імені сервісу
    const url = `http://strapi:1337/api/products?filters[article][$contains]=${safeArticle}&publicationState=preview&populate=*`

    const response = await fetch(url)
    const json: any = await response.json()

    if (json.data && json.data.length > 0) {
      return json.data[0]
    }
    return null
  } catch (err) {
    console.error(`Strapi fetch error for SKU ${sku}:`, err)
    return null
  }
}

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const productModule = req.scope.resolve(Modules.PRODUCT)
  const pricingModule = req.scope.resolve(Modules.PRICING)
  const inventoryModule = req.scope.resolve(Modules.INVENTORY)
  const remoteLink = req.scope.resolve(ContainerRegistrationKeys.REMOTE_LINK)
  const remoteQuery = req.scope.resolve(ContainerRegistrationKeys.REMOTE_QUERY)

  const LOCATION_ID = "sloc_01KRK60RA68BMKM7SBSDW8EEH1"
  const SALES_CHANNEL_ID = "sc_01KRHFDVZGY7GEST6J2RVXTN0X"

  const items = Array.isArray(req.body) ? req.body : [req.body]

  const report = {
    total: items.length,
    success: 0,
    failed: 0,
    details: [] as any[]
  }

  const skus = items.map(i => String(i.sku || "").trim()).filter(Boolean)
  const variants = await productModule.listProductVariants(
    { sku: skus },
    { relations: ["product"] }
  )
  const variantMap = new Map()
  variants.forEach(v => variantMap.set(v.sku, v))

  const categoryCache = new Map<string, string>()

  async function ensureCategoryTree(path: string): Promise<string | null> {
    if (!path) return null
    if (categoryCache.has(path)) return categoryCache.get(path)!

    const parts = path.split("/")
    let parent_id: string | null = null
    let lastId: string | null = null

    for (const partRaw of parts) {
      const part = partRaw.trim()
      if (!part) continue

      const key: string = `${parent_id || "root"}>${part}`

      if (categoryCache.has(key)) {
        parent_id = categoryCache.get(key)!
        lastId = parent_id
        continue
      }

      const existing = await productModule.listProductCategories({
        name: [part],
        parent_category_id: parent_id ? [parent_id] : [null as any]
      })

      let category: any
      if (existing.length > 0) {
        category = existing[0]
      } else {
        try {
          const created: any[] = await productModule.createProductCategories([{
            name: part,
            parent_category_id: parent_id,
            handle: `${part.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${parent_id ? parent_id.slice(-4) : 'root'}`
          }])
          category = created[0]
        } catch (catErr: any) {
          // Якщо handle вже існує — шукаємо по handle
          if (catErr.message && catErr.message.includes('already exists')) {
            const handle = `${part.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${parent_id ? parent_id.slice(-4) : 'root'}`
            const byHandle = await productModule.listProductCategories({
              handle: [handle]
            })
            if (byHandle.length > 0) {
              category = byHandle[0]
            } else {
              throw catErr
            }
          } else {
            throw catErr
          }
        }
      }

      categoryCache.set(key, category.id)
      parent_id = category.id
      lastId = category.id
    }

    categoryCache.set(path, lastId!)
    return lastId
  }

  for (const item of items) {
    const safeSku = String(item.sku || "").trim()

    if (!safeSku) {
      report.failed++
      report.details.push({ sku: "EMPTY", error: "Missing SKU" })
      continue
    }

    try {
      const strapiProduct = await getStrapiData(safeSku)

      let variant = variantMap.get(safeSku)
      let productId: string
      const categoryId = await ensureCategoryTree(item.category)

      if (!variant) {
        const createdProducts = await productModule.createProducts([{
          title: item.name,
          handle: safeSku.toLowerCase().replace(/[^a-z0-9]/g, '-'),
          subtitle: item.brand,
          status: "published" as any,
          category_ids: categoryId ? [categoryId] : [],
          options: [{ title: "Default", values: ["Default"] }],
          variants: [{
            title: "Default",
            sku: safeSku,
            options: { Default: "Default" },
            manage_inventory: true
          }]
        }])

        productId = createdProducts[0].id

        await remoteLink.create({
          [Modules.PRODUCT]: { product_id: productId },
          ["sales_channel"]: { sales_channel_id: SALES_CHANNEL_ID }
        })

        const newVariants = await productModule.listProductVariants({ product_id: [productId] })
        variant = newVariants[0]
      } else {
        productId = variant.product.id

        await remoteLink.create({
          [Modules.PRODUCT]: { product_id: productId },
          ["sales_channel"]: { sales_channel_id: SALES_CHANNEL_ID }
        })
      }

      const existingProduct = await productModule.retrieveProduct(productId, { relations: ["images"] })

      let imagesData: { url: string }[] = []

      // Strapi v5 — дані без .attributes
      if (strapiProduct?.main_image?.url) {
        // Головне фото
        imagesData.push({ url: strapiProduct.main_image.url })
      }

      // Або якщо є поле images (масив)
      if (strapiProduct?.images && Array.isArray(strapiProduct.images)) {
        imagesData = strapiProduct.images.map((img: any) => ({ url: img.url }))
      }

      await productModule.updateProducts(productId, {
        title: item.name,
        description: strapiProduct?.attributes?.description || "",
        subtitle: item.brand,
        images: imagesData.length > 0 ? imagesData : (existingProduct.images as any),
        category_ids: categoryId ? [categoryId] : [],
        metadata: {
          ...(existingProduct.metadata || {}),
          rrc_price: item.price_rrc,
          brand: item.brand,
          series: item.series,
          strapi_id: strapiProduct ? strapiProduct.id : null,
          attributes: item.attributes || {}
        }
      })

      const linkDataResults = await (remoteQuery as any)({
        entity: "variant",
        fields: ["id", "price_set.id", "inventory_items.inventory_item_id"],
        filters: { id: [variant.id] }
      })

      const linkData = linkDataResults[0]
      const priceSetId = linkData?.price_set?.id
      const inventoryItemId = linkData?.inventory_items?.[0]?.inventory_item_id

      const finalPrice = (item.price_ecom && Number(item.price_ecom) > 0)
        ? Number(item.price_ecom)
        : Number(item.price_rrc)

      if (priceSetId) {
        await pricingModule.updatePriceSets(priceSetId, {
          prices: [{ currency_code: "uah", amount: finalPrice }]
        })
      } else {
        const ps = await pricingModule.createPriceSets([{
          prices: [{ currency_code: "uah", amount: finalPrice }]
        }])
        await remoteLink.create({
          [Modules.PRODUCT]: { variant_id: variant.id },
          [Modules.PRICING]: { price_set_id: ps[0].id }
        })
      }

      let invId = inventoryItemId

      if (!invId) {
        const [existingInv] = await inventoryModule.listInventoryItems({ sku: [safeSku] })

        if (existingInv) {
          invId = existingInv.id
        } else {
          const createdInv = await inventoryModule.createInventoryItems([{ sku: safeSku, title: item.name }])
          invId = createdInv[0].id
        }

        await remoteLink.create({
          [Modules.PRODUCT]: { variant_id: variant.id },
          [Modules.INVENTORY]: { inventory_item_id: invId }
        })
      }

      const levelPayload = {
        inventory_item_id: invId,
        location_id: LOCATION_ID,
        stocked_quantity: Number(item.inventory) || 0
      }

      const invLevels = await inventoryModule.listInventoryLevels({
        inventory_item_id: [invId],
        location_id: [LOCATION_ID]
      })

      if (invLevels.length > 0) {
        await inventoryModule.updateInventoryLevels([levelPayload])
      } else {
        await inventoryModule.createInventoryLevels([levelPayload])
      }

      report.success++
      report.details.push({ sku: safeSku, status: "OK", price: finalPrice, stock: item.inventory })

    } catch (error: any) {
      report.failed++
      report.details.push({ sku: safeSku, error: error.message })
    }
  }

  console.log("\n=== SYNC REPORT ===")
  console.table({
    "Total": report.total,
    "Success": report.success,
    "Failed": report.failed
  })
  if (report.details.length > 0) {
    console.table(report.details.slice(0, 10).map(d => ({
      SKU: d.sku,
      Status: d.status || "ERROR",
      Price: d.price,
      Stock: d.stock,
      Error: d.error ? d.error.substring(0, 50) : ""
    })))
  }
  console.log("===================\n")

  return res.json({
    success: report.failed === 0,
    stats: {
      total: report.total,
      synced: report.success,
      failed: report.failed
    },
    results: report.details
  })
}