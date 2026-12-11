/**
 * upload-local-images.js
 * Завантажує фото з data/images на Cloudinary через Strapi і прив'язує до товарів
 * Пропускає товари у яких вже є main_image
 * Запуск: node upload-local-images.js
 */

const axios  = require('axios');
const fs     = require('fs');
const path   = require('path');
const FormData = require('form-data');
const config = require('./config');

const api = axios.create({
    baseURL: `${config.strapi.baseURL}/api`,
    headers: { 'Authorization': `Bearer ${config.strapi.apiToken}`, 'Content-Type': 'application/json' }
});

async function getAllProducts() {
    const res = await api.get('/products?populate=main_image&pagination[pageSize]=100');
    return res.data?.data || [];
}

async function uploadFile(filePath, sku) {
    const filename = `product_${sku}.png`;
    const form = new FormData();
    form.append('files', fs.createReadStream(filePath), filename);

    const res = await axios.post(`${config.strapi.baseURL}/api/upload`, form, {
        headers: { ...form.getHeaders(), 'Authorization': `Bearer ${config.strapi.apiToken}` },
        maxContentLength: Infinity,
        maxBodyLength: Infinity,
    });
    return res.data?.[0]?.id || null;
}

async function main() {
    const products = await getAllProducts();
    console.log(`📦 Товарів: ${products.length}\n`);

    let uploaded = 0, skipped = 0, noFile = 0, errors = 0;

    for (const p of products) {
        const sku = p.sku;

        if (p.main_image) {
            console.log(`  ⏩ ${sku}: вже має фото`);
            skipped++;
            continue;
        }

        // Шукаємо файл за SKU
        const filePath = path.join(config.paths.imagesDir, `${sku}.png`);
        if (!fs.existsSync(filePath)) {
            console.warn(`  ⚠️  ${sku}: файл не знайдено (${filePath})`);
            noFile++;
            continue;
        }

        const stat = fs.statSync(filePath);
        if (stat.size === 0) {
            console.warn(`  ⚠️  ${sku}: файл пустий (0 байт), пропускаємо`);
            noFile++;
            continue;
        }

        try {
            console.log(`  📤 ${sku}: завантажую ${(stat.size / 1024 / 1024).toFixed(1)}MB...`);
            const imageId = await uploadFile(filePath, sku);

            if (!imageId) {
                console.error(`  ❌ ${sku}: upload повернув null`);
                errors++;
                continue;
            }

            await api.put(`/products/${p.documentId}`, { data: { main_image: imageId } });
            console.log(`  ✅ ${sku}: завантажено і прив'язано (id: ${imageId})`);
            uploaded++;
        } catch (err) {
            console.error(`  ❌ ${sku}:`, err.response?.data?.error?.message || err.message);
            errors++;
        }
    }

    console.log(`\n🏁 Готово!`);
    console.log(`   ✅ Завантажено і прив'язано: ${uploaded}`);
    console.log(`   ⏩ Вже мали фото:             ${skipped}`);
    console.log(`   ⚠️  Файл не знайдено/пустий:  ${noFile}`);
    console.log(`   ❌ Помилок:                   ${errors}`);
}

main().catch(console.error);
