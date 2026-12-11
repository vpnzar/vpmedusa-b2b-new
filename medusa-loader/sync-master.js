const fs = require('fs');
const path = require('path');
const xml2js = require('xml2js');
const config = require('./config');

const StrapiClient = require('./strapi-client');
const medusa = require('./medusa-client');
const { formatTitle } = require('./helpers');

const strapi = new StrapiClient(config.strapi.baseURL, config.strapi.apiToken);

const DATA_FOLDER    = config.paths.inboxDir;
const ARCHIVE_FOLDER = path.join(DATA_FOLDER, 'archive');

if (!fs.existsSync(ARCHIVE_FOLDER)) fs.mkdirSync(ARCHIVE_FOLDER);

async function parseXML(filePath) {
    const xml = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
    const parser = new xml2js.Parser({ explicitArray: false });
    return await parser.parseStringPromise(xml);
}

async function processItem(item) {
    // SKU — єдиний канонічний ідентифікатор
    const sku     = item.sku || item.article || (item.Реквизиты && item.Реквизиты.Артикул) || '';
    const rawName = item.name || item.title  || item.Наименование || 'Товар без назви';
    const cleanName = formatTitle(rawName, sku);

    await strapi.sync(item, cleanName);
    await medusa.sync(item, cleanName);
}

async function main() {
    const files = fs.readdirSync(DATA_FOLDER).filter(f =>
        f.endsWith('.json') || f.endsWith('.xml')
    );

    if (files.length === 0) {
        console.log('📂 Папка пуста, файлів для обробки немає.');
        return;
    }

    console.log(`🚀 Починаю обробку ${files.length} файлів...`);

    for (const file of files) {
        const filePath = path.join(DATA_FOLDER, file);
        console.log(`\n📄 Обробка файлу: ${file}`);

        try {
            let items = [];

            if (file.endsWith('.json')) {
                let raw = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '').trim();
                const parsed = JSON.parse(raw);

                if (Array.isArray(parsed)) {
                    items = parsed;
                } else if (parsed && typeof parsed === 'object') {
                    // Шукаємо перший масивний ключ: items, products, Товары або будь-який
                    const arrayKey = ['items', 'products', 'Товары'].find(k => Array.isArray(parsed[k]))
                        || Object.keys(parsed).find(k => Array.isArray(parsed[k]));
                    items = arrayKey ? parsed[arrayKey] : [parsed];
                }

                if (!items.length) throw new Error('Не вдалося знайти масив товарів.');

            } else if (file.endsWith('.xml')) {
                const data = await parseXML(filePath);
                items = Array.isArray(data.items) ? data.items : [data.items];
            }

            console.log(`📦 Знайдено товарів: ${items.length}`);

            for (const item of items) {
                try {
                    await processItem(item);
                } catch (err) {
                    const skuLog = item.sku || item.article || 'невідомий';
                    console.error(`❌ Помилка товару ${skuLog}:`, err.message);
                }
            }

            fs.renameSync(filePath, path.join(ARCHIVE_FOLDER, file));
            console.log(`✅ ${file} → archive`);

        } catch (err) {
            console.error(`💥 КРИТИЧНА ПОМИЛКА у ${file}:`, err.message);
        }
    }

    console.log('\n🏁 Всі черги оброблені.');
}

main().catch(console.error);
