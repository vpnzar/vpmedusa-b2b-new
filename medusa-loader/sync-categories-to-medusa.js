/**
 * sync-categories-to-medusa.js
 * Синхронізує дерево категорій зі Strapi → Medusa
 * Зберігає ієрархію parent/children
 * Запуск: node sync-categories-to-medusa.js
 *
 * АРХІТЕКТУРНЕ РІШЕННЯ (зафіксовано):
 * Фронт бере категорії/меню зі Strapi. Дерево категорій у Medusa
 * тримаємо все одно — це стандартна практика для Medusa-бекенду:
 * знадобиться для фільтрації в Medusa admin, промо/знижок "на категорію",
 * звітів по складу за категоріями тощо. Тобто скрипт лишається в pipeline.
 *
 * TODO (поки не зроблено, окрема задача):
 * medusa-client.js зараз НЕ проставляє categories товару при createProduct/
 * updateProduct — тобто це дерево в Medusa наразі порожнє (товарів у ньому
 * немає). Щоб мало сенс, треба:
 *   1. Тут-таки будувати map "назва категорії в Strapi" → "id категорії в Medusa"
 *   2. Передавати цей map у medusa-client.js (або зберігати десь спільно),
 *      щоб createProduct/updateProduct міг проставити category_ids товару
 *      за назвою категорії з JSON-товару / Strapi-запису.
 * Без цього кроку sync-категорій — лише каркас без наповнення.
 */

const axios = require('axios');
const config = require('./config');

// ─── AUTH ────────────────────────────────────────────────────────────────────

let _token = null;
async function getMedusaToken() {
    if (_token) return _token;
    const res = await axios.post(`${config.medusa.baseURL}/auth/user/emailpass`, {
        email: config.medusa.email,
        password: config.medusa.password
    });
    _token = res.data?.token;
    return _token;
}
function mh() {
    return { Authorization: `Bearer ${_token}`, 'Content-Type': 'application/json' };
}

// ─── STRAPI: отримати всі категорії ─────────────────────────────────────────

async function getStrapiCategories() {
    const res = await axios.get(
        `${config.strapi.baseURL}/api/categories?populate=parent&pagination[pageSize]=200`,
        { headers: { Authorization: `Bearer ${config.strapi.apiToken}` } }
    );
    return res.data?.data || [];
}

// ─── MEDUSA: категорії ───────────────────────────────────────────────────────

async function getMedusaCategories() {
    const res = await axios.get(
        `${config.medusa.baseURL}/admin/product-categories?limit=200&fields=id,name,handle,parent_category_id`,
        { headers: mh() }
    );
    return res.data?.product_categories || [];
}

async function createMedusaCategory(name, handle, parentId) {
    const payload = { name, handle, is_active: true, is_internal: false };
    if (parentId) payload.parent_category_id = parentId;

    const res = await axios.post(`${config.medusa.baseURL}/admin/product-categories`, payload, { headers: mh() });
    return res.data?.product_category;
}

async function updateMedusaCategory(id, name, handle, parentId) {
    const payload = { name, handle };
    if (parentId !== undefined) payload.parent_category_id = parentId ?? null;
    const res = await axios.post(`${config.medusa.baseURL}/admin/product-categories/${id}`, payload, { headers: mh() });
    return res.data?.product_category;
}

// ─── SYNC ────────────────────────────────────────────────────────────────────

async function main() {
    await getMedusaToken();
    console.log('🔑 Medusa авторизовано\n');

    // 1. Отримуємо всі категорії зі Strapi
    const strapiCats = await getStrapiCategories();
    console.log(`📂 Strapi: ${strapiCats.length} категорій`);

    // 2. Отримуємо існуючі категорії з Medusa (map: handle → id)
    const medusaCats = await getMedusaCategories();
    const medusaMap = {}; // handle → { id, name }
    for (const c of medusaCats) {
        medusaMap[c.handle] = c;
    }
    console.log(`📦 Medusa: ${medusaCats.length} категорій вже є\n`);

    // 3. Будуємо map Strapi: documentId → slug (для прив'язки parent)
    const strapiDocToHandle = {};
    for (const c of strapiCats) {
        if (c.slug) strapiDocToHandle[c.documentId] = c.slug;
    }

    // 4. Сортуємо: спочатку категорії без parent (root), потім дочірні
    const roots    = strapiCats.filter(c => !c.parent);
    const children = strapiCats.filter(c =>  c.parent);

    const ordered = [...roots, ...children];

    // map: strapiDocumentId → medusaId (для прив'язки parent)
    const createdMap = {}; // documentId → medusa id

    let created = 0, updated = 0, errors = 0;

    for (const cat of ordered) {
        const name   = cat.name;
        const handle = cat.slug || name.toLowerCase().replace(/[^a-z0-9а-яёіїєa-z]+/gi, '-').replace(/^-|-$/g, '');

        // Знаходимо parentId в Medusa
        let parentMedusaId = null;
        if (cat.parent?.documentId) {
            parentMedusaId = createdMap[cat.parent.documentId] || null;
            if (!parentMedusaId) {
                // Шукаємо в вже існуючих
                const parentHandle = strapiDocToHandle[cat.parent.documentId];
                parentMedusaId = parentHandle ? medusaMap[parentHandle]?.id : null;
            }
        }

        try {
            if (medusaMap[handle]) {
                // Оновлюємо
                await updateMedusaCategory(medusaMap[handle].id, name, handle, parentMedusaId);
                createdMap[cat.documentId] = medusaMap[handle].id;
                console.log(`  🔄 "${name}" (${handle}): оновлено`);
                updated++;
            } else {
                // Створюємо
                const newCat = await createMedusaCategory(name, handle, parentMedusaId);
                createdMap[cat.documentId] = newCat.id;
                medusaMap[handle] = newCat; // оновлюємо локальний map
                console.log(`  ✅ "${name}" (${handle}): створено${parentMedusaId ? ' (дочірня)' : ''}`);
                created++;
            }
        } catch (err) {
            console.error(`  ❌ "${name}":`, err.response?.data?.message || err.message);
            errors++;
        }
    }

    console.log(`\n🏁 Готово! Створено: ${created}, оновлено: ${updated}, помилок: ${errors}`);
}

main().catch(console.error);
