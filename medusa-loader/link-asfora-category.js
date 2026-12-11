/**
 * link-asfora-category.js
 * Прив'язує всі товари вказаної серії до вказаної категорії.
 * Використовує кастомний endpoint /api/products/:documentId/set-categories,
 * бо стандартний REST API Strapi v5 не приймає запис manyToMany "categories"
 * напряму через PUT /api/products/:id (помилка "Invalid key categories").
 *
 * Запуск за замовчуванням (Asfora → "Розетки та вимикачі"):
 *   node link-asfora-category.js
 *
 * Запуск для іншої серії/категорії:
 *   node link-asfora-category.js "Zenit" "Розетки та вимикачі"
 *
 * Можна також імпортувати як функцію з іншого скрипта:
 *   const { linkSeriesToCategory } = require('./link-asfora-category');
 *   await linkSeriesToCategory('Zenit', 'Розетки та вимикачі');
 */

const axios = require('axios');
const config = require('./config');

const api = axios.create({
    baseURL: `${config.strapi.baseURL}/api`,
    headers: { 'Authorization': `Bearer ${config.strapi.apiToken}`, 'Content-Type': 'application/json' }
});

async function linkSeriesToCategory(seriesFilter, categoryName) {
    const catRes = await api.get(`/categories?filters[name][$eq]=${encodeURIComponent(categoryName)}`);
    const category = catRes.data?.data?.[0];
    if (!category) throw new Error(`Категорію "${categoryName}" не знайдено`);
    console.log(`📂 Категорія: "${category.name}" (${category.documentId})`);

    const prodRes = await api.get(
        `/products?filters[series][$eq]=${encodeURIComponent(seriesFilter)}&populate=categories&pagination[pageSize]=100`
    );
    const products = prodRes.data?.data || [];
    console.log(`📦 Товарів серії "${seriesFilter}": ${products.length}\n`);

    let linked = 0, skipped = 0, errors = 0;

    for (const p of products) {
        const existingCatIds = (p.categories || []).map(c => c.documentId);
        const alreadyLinked = existingCatIds.includes(category.documentId);

        if (alreadyLinked) {
            console.log(`  ⏩ ${p.sku}: вже прив'язано`);
            skipped++;
            continue;
        }

        const newCatIds = [...new Set([...existingCatIds, category.documentId])];

        try {
            await api.post(`/products/${p.documentId}/set-categories`, { categoryIds: newCatIds });
            console.log(`  ✅ ${p.sku}: прив'язано до "${category.name}"`);
            linked++;
        } catch (err) {
            console.error(`  ❌ ${p.sku}:`, err.response?.data?.error?.message || err.message);
            errors++;
        }
    }

    console.log(`\n🏁 Готово! Прив'язано: ${linked}, вже мали: ${skipped}, помилок: ${errors}`);
    return { linked, skipped, errors };
}

// Запуск напряму з командного рядка: node link-asfora-category.js [series] [categoryName]
if (require.main === module) {
    const [, , seriesArg, categoryArg] = process.argv;
    const series = seriesArg || 'Asfora';
    const categoryName = categoryArg || 'Розетки та вимикачі';

    linkSeriesToCategory(series, categoryName).catch(e => console.error('ERR:', e.message));
}

module.exports = { linkSeriesToCategory };
