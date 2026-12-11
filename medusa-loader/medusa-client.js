/**
 * medusa-client.js — синхронізація товарів з Medusa v2 Admin API
 */

const axios = require('axios');
const config = require('./config');

const BASE_URL = (config.medusa?.baseURL || 'http://localhost:9000').trim();
const EMAIL    = config.medusa?.email    || '';
const PASSWORD = config.medusa?.password || '';

let _token     = null;
let _channelId = config.medusa?.channelId || null;

async function getToken() {
    if (_token) return _token;
    const res = await axios.post(`${BASE_URL}/auth/user/emailpass`, { email: EMAIL, password: PASSWORD });
    _token = res.data?.token;
    if (!_token) throw new Error('Medusa auth failed');
    console.log('🔑 Medusa: авторизовано');
    return _token;
}

function h() {
    return { Authorization: `Bearer ${_token}`, 'Content-Type': 'application/json' };
}

async function getDefaultChannelId() {
    if (_channelId) return _channelId;
    const res = await axios.get(`${BASE_URL}/admin/sales-channels`, { headers: h() });
    const ch = res.data?.sales_channels?.[0];
    if (!ch) throw new Error('Немає sales channel');
    _channelId = ch.id;
    console.log(`📡 Medusa channel: ${ch.name}`);
    return _channelId;
}

async function findProductBySku(sku) {
    const res = await axios.get(
        `${BASE_URL}/admin/products?q=${encodeURIComponent(sku)}&limit=50&fields=id,title,variants.sku`,
        { headers: h() }
    );
    return (res.data?.products || []).find(p => p.variants?.some(v => v.sku === sku)) || null;
}

async function setInventory(variantId, quantity) {
    try {
        const res = await axios.get(`${BASE_URL}/admin/inventory-items?variant_id=${variantId}`, { headers: h() });
        const inv = res.data?.inventory_items?.[0];
        if (!inv) return;

        const locRes = await axios.get(`${BASE_URL}/admin/stock-locations?limit=1`, { headers: h() });
        const locId = locRes.data?.stock_locations?.[0]?.id;
        if (!locId) return;

        try {
            await axios.post(`${BASE_URL}/admin/inventory-items/${inv.id}/location-levels/${locId}`,
                { stocked_quantity: quantity }, { headers: h() });
        } catch {
            await axios.post(`${BASE_URL}/admin/inventory-items/${inv.id}/location-levels`,
                { location_id: locId, stocked_quantity: quantity }, { headers: h() });
        }
    } catch { /* не критично */ }
}

async function createProduct(sku, name, item, channelId) {
    // Medusa v2: amount зберігається у звичайних одиницях валюти (грн), а не в копійках — без *100
    const price  = Number(item.price_ecom || item.price) || 0;
    const handle = sku.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

    const payload = {
        title:          name,
        handle,
        status:         'published',
        sales_channels: [{ id: channelId }],
        options:        [{ title: 'Type', values: ['Standard'] }],
        variants: [{
            title:            'Standard',
            sku,
            manage_inventory: true,
            options:          { Type: 'Standard' },
            prices:           [{ currency_code: 'uah', amount: price }]
        }]
    };

    // Зберігаємо серію в metadata — потрібно, щоб потім знаходити товари
    // серії для прив'язки до категорії (categories не приходять з фіда,
    // лінкуються окремим кроком, як і в Strapi — див. link-asfora-category.js)
    if (item.series) payload.metadata = { series: String(item.series) };

    const res = await axios.post(`${BASE_URL}/admin/products`, payload, { headers: h() });

    const product = res.data?.product;
    if (!product) throw new Error('create product не повернув дані');

    const variantId = product.variants?.[0]?.id;
    if (variantId) await setInventory(variantId, Number(item.inventory || item.stock) || 0);

    return product.id;
}

async function updateProduct(product, sku, name, item) {
    // Medusa v2: amount зберігається у звичайних одиницях валюти (грн), а не в копійках — без *100
    const price   = Number(item.price_ecom || item.price) || 0;
    const variant = product.variants?.find(v => v.sku === sku) || product.variants?.[0];
    if (!variant) return;

    await axios.post(
        `${BASE_URL}/admin/products/${product.id}/variants/${variant.id}`,
        { prices: [{ currency_code: 'uah', amount: price }] },
        { headers: h() }
    );

    // Донаповнюємо metadata.series, якщо товар створювався ще до того,
    // як ми почали це зберігати
    if (item.series) {
        try {
            await axios.post(
                `${BASE_URL}/admin/products/${product.id}`,
                { metadata: { ...(product.metadata || {}), series: String(item.series) } },
                { headers: h() }
            );
        } catch { /* не критично, наступний прогін підхопить */ }
    }

    await setInventory(variant.id, Number(item.inventory || item.stock) || 0);
}

// ── Прив'язка товарів до категорії за серією (аналог link-asfora-category.js для Strapi) ──

async function getCategoryIdByName(name) {
    const res = await axios.get(
        `${BASE_URL}/admin/product-categories?limit=200&fields=id,name`,
        { headers: h() }
    );
    const cats = res.data?.product_categories || [];
    const found = cats.find(c => c.name.trim().toLowerCase() === name.trim().toLowerCase());
    return found?.id || null;
}

async function getProductsBySeries(series) {
    const res = await axios.get(
        `${BASE_URL}/admin/products?limit=200&fields=id,title,metadata,categories.id`,
        { headers: h() }
    );
    const all = res.data?.products || [];
    return all.filter(p => p.metadata?.series === series);
}

/**
 * Прив'язує всі Medusa-товари з metadata.series === seriesFilter
 * до категорії categoryName (має вже існувати — див. sync-categories-to-medusa.js).
 */
async function linkSeriesToCategory(seriesFilter, categoryName) {
    await getToken();

    const categoryId = await getCategoryIdByName(categoryName);
    if (!categoryId) {
        console.warn(`  ⚠️  Medusa: категорію "${categoryName}" не знайдено (запусти sync-categories-to-medusa.js)`);
        return { linked: 0, skipped: 0, errors: 0 };
    }

    const products = await getProductsBySeries(seriesFilter);
    console.log(`📦 Medusa: товарів серії "${seriesFilter}": ${products.length}`);

    let linked = 0, skipped = 0, errors = 0;

    for (const p of products) {
        const existingIds = (p.categories || []).map(c => c.id);
        if (existingIds.includes(categoryId)) {
            skipped++;
            continue;
        }
        try {
            await axios.post(
                `${BASE_URL}/admin/products/${p.id}`,
                { categories: [...existingIds, categoryId].map(id => ({ id })) },
                { headers: h() }
            );
            console.log(`  ✅ Medusa ${p.title}: прив'язано до "${categoryName}"`);
            linked++;
        } catch (err) {
            console.error(`  ❌ Medusa ${p.title}:`, err.response?.data?.message || err.message);
            errors++;
        }
    }

    console.log(`🏁 Medusa категорії: прив'язано ${linked}, вже мали ${skipped}, помилок ${errors}`);
    return { linked, skipped, errors };
}

module.exports = {
    async sync(item, cleanName) {
        const sku = String(item.sku || item.article || '').trim();
        if (!sku) return;

        try {
            await getToken();
            const channelId = await getDefaultChannelId();
            const existing  = await findProductBySku(sku);

            if (existing) {
                await updateProduct(existing, sku, cleanName, item);
                console.log(`  🔄 Medusa ${sku}: оновлено`);
            } else {
                await createProduct(sku, cleanName, item, channelId);
                console.log(`  ✅ Medusa ${sku}: створено`);
            }
        } catch (err) {
            console.error(`  ❌ Medusa ${sku}:`, err.response?.data?.message || err.message);
        }
    },
    linkSeriesToCategory
};
