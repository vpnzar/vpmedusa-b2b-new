/**
 * setup-categories.js
 * Створює дерево категорій (Електротовари → підкатегорії → підпідкатегорії) у Strapi.
 *
 * УВАГА: прив'язку товарів до категорій цей скрипт більше не робить.
 * Раніше тут була функція linkAsforaProducts(), яка прив'язувала товари
 * серії Asfora через PUT /products/:documentId { data: { categories: [...] } } —
 * це не працює в Strapi v5 (manyToMany кидає помилку "Invalid key categories").
 * Правильний робочий спосіб — кастомний endpoint /set-categories,
 * винесений окремо в link-asfora-category.js. Використовуй його:
 *
 *   node setup-categories.js              # спочатку дерево категорій
 *   node link-asfora-category.js          # потім прив'язка товарів Asfora
 *   node link-asfora-category.js Zenit "Розетки та вимикачі"   # або іншої серії
 *
 * Запуск: node setup-categories.js
 */

const axios = require('axios');
const config = require('./config');

const api = axios.create({
    baseURL: `${config.strapi.baseURL}/api`,
    headers: { 'Authorization': `Bearer ${config.strapi.apiToken}`, 'Content-Type': 'application/json' }
});

// ─── ДЕРЕВО КАТЕГОРІЙ (за структурою Leroy Merlin електротовари) ─────────────
const TREE = {
  name: 'Електротовари',
  slug: 'elektrotovary',
  children: [
    {
      name: 'Електрофурнітура',
      slug: 'elektrofurnitura',
      children: [
        { name: 'Розетки та вимикачі',      slug: 'rozetky-ta-vymykachi' },
        { name: 'Вилки та гнізда',           slug: 'vylky-ta-hnizda' },
        { name: 'Рамки для розеток',         slug: 'ramky-dlia-rozetek' },
        { name: 'Аксесуари для розеток',     slug: 'aksesuary-dlia-rozetek' },
        { name: 'Перехідники',               slug: 'perekhidnyky' },
        { name: 'Вимикач для бра',           slug: 'vymykach-dlia-bra' },
      ]
    },
    {
      name: 'Кабель та електропроводка',
      slug: 'kabel-ta-elektroprovodka',
      children: [
        { name: 'Кабель',                    slug: 'kabel' },
        { name: 'Кабельні канали та труби',  slug: 'kabelni-kanaly-ta-truby' },
        { name: 'Кріплення кабелю',          slug: 'kriplennia-kabeliu' },
        { name: 'З\'єднання кабелю',         slug: 'ziednannia-kabeliu' },
        { name: 'Подовжувачі',               slug: 'podovzhuvachi' },
        { name: 'Гермовводи',                slug: 'hermovvody' },
      ]
    },
    {
      name: 'Електромонтажне устаткування',
      slug: 'elektromotnazh',
      children: [
        { name: 'Розподільні щити та коробки', slug: 'rozpodilni-schyty' },
        { name: 'Автоматичні вимикачі',        slug: 'avtomatychni-vymykachi' },
        { name: 'УЗО та диференціали',         slug: 'uzo' },
        { name: 'Лічильники електроенергії',   slug: 'lichylnyky' },
      ]
    },
    {
      name: 'Освітлення',
      slug: 'osvitlennia',
      children: [
        { name: 'Лампи',                     slug: 'lampy' },
        { name: 'Світильники',               slug: 'svitylnyky' },
        { name: 'Прожектори',                slug: 'prozhektory' },
        { name: 'Стрічки LED',               slug: 'strichky-led' },
      ]
    },
    {
      name: 'Інструмент та тестери',
      slug: 'instrument-ta-testery',
      children: [
        { name: 'Викрутки та набори',        slug: 'vykrutky' },
        { name: 'Індикатори та тестери',     slug: 'indykatory' },
      ]
    },
  ]
};

// ─── HELPERS ─────────────────────────────────────────────────────────────────

async function findCategory(name) {
    const res = await api.get(`/categories?filters[name][$eq]=${encodeURIComponent(name)}&populate=parent`);
    return res.data?.data?.[0] || null;
}

async function createCategory(name, slug, parentId) {
    const data = { name, slug, publishedAt: new Date().toISOString() };
    if (parentId) data.parent = parentId;
    const res = await api.post('/categories', { data });
    return res.data?.data;
}

async function ensureCategory(name, slug, parentId = null) {
    let cat = await findCategory(name);
    if (cat) {
        process.stdout.write(`  ⏩ вже є: ${name}\n`);
        return cat;
    }
    cat = await createCategory(name, slug, parentId);
    process.stdout.write(`  ✅ створено: ${name}\n`);
    return cat;
}

async function buildTree(node, parentId = null, depth = 0) {
    const prefix = '  '.repeat(depth);
    process.stdout.write(`${prefix}📁 ${node.name}\n`);
    const cat = await ensureCategory(node.name, node.slug, parentId);
    const id = cat?.id || cat?.documentId;

    if (node.children) {
        for (const child of node.children) {
            await buildTree(child, id, depth + 1);
        }
    }
    return cat;
}

// ─── MAIN ─────────────────────────────────────────────────────────────────────

async function main() {
    console.log('🌳 Створюю дерево категорій...\n');
    await buildTree(TREE);
    console.log('\n🏁 Дерево готове. Тепер прив\'яжи товари: node link-asfora-category.js');
}

main().catch(console.error);
