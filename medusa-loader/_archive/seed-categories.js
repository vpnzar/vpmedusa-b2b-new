/**
 * seed-categories.js
 * Створює дерево категорій "Електротовари" як на leroymerlin.ua/u/elektrotovary
 * Запуск: node seed-categories.js
 */

const axios = require('axios');
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const BASE_URL  = process.env.STRAPI_LOADER_URL   || 'http://localhost:1337';
const API_TOKEN = process.env.STRAPI_LOADER_TOKEN || '';

const api = axios.create({
    baseURL: `${BASE_URL}/api`,
    headers: { 'Authorization': `Bearer ${API_TOKEN}`, 'Content-Type': 'application/json' }
});

// Дерево категорій: Електротовари → Leroy Merlin style
const TREE = {
    name: 'Електротовари',
    children: [
        {
            name: 'Електрофурнітура',
            children: [
                { name: 'Розетки та вимикачі' },
                { name: 'Вилки та гнізда' },
                { name: 'Рамки для розеток' },
                { name: 'Аксесуари для розеток' },
                { name: 'Перехідники' },
                { name: 'Вимикач для бра, перемикач' },
            ]
        },
        {
            name: 'Кабель та системи електропроводки',
            children: [
                { name: 'Супутній інструмент та тестера' },
                { name: 'Подовжувачі' },
                { name: "З'єднання кабелю" },
                { name: 'Кріплення кабелю' },
                { name: 'Кабель' },
                { name: 'Гермовводи для кабелю' },
                { name: 'Кабельні канали та труби' },
                { name: 'Металорукав' },
                { name: 'Труба гофрована' },
            ]
        },
        {
            name: "З'єднання систем електропроводки",
            children: [
                { name: 'Затискачі типу «крокодил»' },
            ]
        },
        {
            name: 'Електромонтажне устаткування',
            children: [
                { name: 'Розподільчі щити' },
                { name: 'Аксесуари для розподільчих щитів' },
            ]
        },
    ]
};

async function findCategory(name) {
    const res = await api.get(`/categories?filters[name][$eq]=${encodeURIComponent(name)}`);
    return res.data?.data?.[0] || null;
}

async function createCategory(name, parentDocId) {
    const payload = {
        name,
        publishedAt: new Date().toISOString(),
    };
    if (parentDocId) payload.parent = parentDocId;

    const res = await api.post('/categories', { data: payload });
    return res.data?.data;
}

async function ensureCategory(name, parentDocId) {
    let existing = await findCategory(name);
    if (existing) {
        console.log(`  ⏩ "${name}" вже існує`);
        // Якщо є parent і він відрізняється — оновлюємо
        if (parentDocId && existing.parent?.documentId !== parentDocId) {
            await api.put(`/categories/${existing.documentId}`, { data: { parent: parentDocId } });
            console.log(`     🔗 прив'язано до батьківської категорії`);
        }
        return existing;
    }
    const created = await createCategory(name, parentDocId);
    console.log(`  ✅ "${name}" створено${parentDocId ? ' (дочірня)' : ''}`);
    return created;
}

async function walk(node, parentDocId = null) {
    const cat = await ensureCategory(node.name, parentDocId);
    if (node.children) {
        for (const child of node.children) {
            await walk(child, cat.documentId);
        }
    }
}

async function main() {
    console.log('🌳 Будую дерево категорій...\n');
    await walk(TREE);
    console.log('\n🏁 Готово!');
}

main().catch(e => console.error('ERR:', e.response?.data?.error?.message || e.message));
