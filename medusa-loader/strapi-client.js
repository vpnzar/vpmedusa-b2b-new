const axios = require('axios');
const FormData = require('form-data');
const { extractColor, extractProtection, extractProductType } = require('./helpers');

class StrapiClient {
    constructor(baseUrl, apiToken) {
        this.baseUrl = baseUrl.trim();
        this.apiToken = apiToken.trim();
        this.api = axios.create({
            baseURL: `${this.baseUrl}/api`,
            headers: {
                'Authorization': `Bearer ${this.apiToken}`,
                'Content-Type': 'application/json'
            }
        });
        this._categoryCache = null;
    }

    // Завантажує фото і повертає id
    async uploadImage(imageUrl, sku) {
        try {
            const response = await axios.get(imageUrl, { responseType: 'stream', timeout: 15000 });
            const filename = `product_${sku}.png`;
            const form = new FormData();
            form.append('files', response.data, filename);

            const res = await axios.post(`${this.baseUrl}/api/upload`, form, {
                headers: { ...form.getHeaders(), 'Authorization': `Bearer ${this.apiToken}` }
            });

            const imgId = res.data?.[0]?.id;
            if (imgId) {
                console.log(`  📸 Фото завантажено: ${filename} (id: ${imgId})`);
            }
            return imgId || null;
        } catch (err) {
            console.error(`  ❌ Помилка завантаження фото для ${sku}:`, err.message);
            return null;
        }
    }

    // Шукає вже завантажене фото за sku
    async findExistingImage(sku) {
        try {
            const res = await axios.get(
                `${this.baseUrl}/api/upload/files?filters[name][$containsi]=product_${sku}`,
                { headers: { 'Authorization': `Bearer ${this.apiToken}` } }
            );
            const files = res.data?.results || res.data;
            return Array.isArray(files) && files.length > 0 ? files[0].id : null;
        } catch {
            return null;
        }
    }

    // Шукає товар за sku
    async findProduct(sku) {
        try {
            const res = await this.api.get(
                `/products?filters[sku][$eq]=${encodeURIComponent(sku)}&populate=main_image`
            );
            return res.data?.data?.[0] || null;
        } catch {
            return null;
        }
    }

    // Завантажує всі категорії один раз і кешує (name -> documentId)
    async loadCategoryMap() {
        if (this._categoryCache) return this._categoryCache;
        const res = await this.api.get('/categories?pagination[pageSize]=200');
        const map = {};
        for (const c of (res.data?.data || [])) {
            map[c.name.trim().toLowerCase()] = c.documentId;
        }
        this._categoryCache = map;
        return map;
    }

    // Прив'язує категорію до товару через кастомний endpoint
    // (стандартний REST API Strapi v5 не приймає запис у manyToMany "categories" напряму)
    async setCategory(documentId, categoryName) {
        if (!categoryName) return;
        try {
            const map = await this.loadCategoryMap();
            const catDocId = map[String(categoryName).trim().toLowerCase()];
            if (!catDocId) {
                console.warn(`  ⚠️  Категорію "${categoryName}" не знайдено в Strapi`);
                return;
            }
            await this.api.post(`/products/${documentId}/set-categories`, { categoryIds: [catDocId] });
        } catch (err) {
            console.error(`  ⚠️  Не вдалося прив'язати категорію "${categoryName}":`, err.response?.data?.error?.message || err.message);
        }
    }

    // Синхронізація товару зі Strapi
    async sync(rawItem, cleanName) {
        const sku = String(rawItem.sku || rawItem.article || '').trim();
        if (!sku) {
            console.warn('  ⚠️  Пропускаємо товар без SKU');
            return null;
        }

        try {
            let imageId = await this.findExistingImage(sku);
            if (!imageId && rawItem.imageUrl) {
                imageId = await this.uploadImage(rawItem.imageUrl, sku);
            }

            const color        = extractColor(rawItem);
            const ipProtection = extractProtection(rawItem);
            const productType  = extractProductType(rawItem);

            const payload = {
                sku,
                name:              cleanName || String(rawItem.name || rawItem.title || ''),
                short_description: rawItem.short_description || undefined,
                description:       rawItem.description       || undefined,
                price:             Number(rawItem.price_ecom || rawItem.price) || 0,
                price_rrc:         Number(rawItem.price_rrc)                  || undefined,
                stock:             Number(rawItem.inventory  || rawItem.stock) || 0,
                series:            rawItem.series  || undefined,
                brand:             rawItem.brand   || undefined,
                color:             color           || undefined,
                ip_protection:     ipProtection    || undefined,
                product_type:      productType     || undefined,
                status:            rawItem.status  || 'published',
                publishedAt:       new Date().toISOString(),
                main_image:        imageId ?? undefined,
            };

            Object.keys(payload).forEach(k => payload[k] === undefined && delete payload[k]);

            const existing = await this.findProduct(sku);
            let documentId;

            if (existing) {
                await this.api.put(`/products/${existing.documentId}`, { data: payload });
                console.log(`🔄 ${sku}: оновлено${imageId ? ' 📸' : ''}${color ? ' 🎨' + color : ''}${ipProtection ? ' 🛡' + ipProtection : ''}${productType ? ' 🔧' + productType : ''}`);
                documentId = existing.documentId;
            } else {
                const res = await this.api.post('/products', { data: payload });
                documentId = res.data?.data?.documentId;
                console.log(`✅ ${sku}: створено${imageId ? ' 📸' : ''}${color ? ' 🎨' + color : ''}${ipProtection ? ' 🛡' + ipProtection : ''}${productType ? ' 🔧' + productType : ''} (${documentId})`);
            }

            // Прив'язка категорії, якщо в JSON є поле category/категорія
            const categoryName = rawItem.category || rawItem.категорія;
            if (categoryName && documentId) {
                await this.setCategory(documentId, categoryName);
            }

            return documentId;
        } catch (err) {
            console.error(`❌ ${sku}:`, err.response?.data?.error?.message || err.message);
            return null;
        }
    }
}

module.exports = StrapiClient;
