const path = require('path');

// Ініціалізуємо dotenv, вказуючи шлях до .env файлу в корені проекту
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

// ── ЄДИНЕ ДЖЕРЕЛО КОНФІГУРАЦІЇ для всіх скриптів medusa-loader ──
// Раніше частина скриптів читала MEDUSA_LOADER_*, частина STRAPI_LOADER_*,
// а деякі мали власні дефолти/хардкод шляхів. Тепер усі скрипти повинні
// робити `const config = require('./config')` і брати значення звідси.

module.exports = {
  // Налаштування Strapi (джерело контенту/категорій)
  strapi: {
    baseURL: process.env.STRAPI_LOADER_URL || 'http://localhost:1337',
    apiToken: process.env.STRAPI_LOADER_TOKEN || ''
  },

  // Налаштування Medusa (комерція: ціни/склад/замовлення)
  medusa: {
    baseURL: process.env.MEDUSA_LOADER_URL || 'http://localhost:9000',
    email: process.env.MEDUSA_LOADER_EMAIL || '',
    password: process.env.MEDUSA_LOADER_PASSWORD || '',
    channelId: process.env.MEDUSA_LOADER_CHANNEL_ID || null
  },

  // Шляхи до вхідних даних
  paths: {
    inboxDir: process.env.STRAPI_LOADER_JSON_DIR || path.resolve(__dirname, '../data/inbox'),
    imagesDir: process.env.STRAPI_LOADER_IMAGES_DIR || path.resolve(__dirname, '../data/images')
  }
};

// Коротка перевірка критичних даних при імпорті конфігу
if (!module.exports.strapi.apiToken) {
  console.error('⚠ [Config Warning]: STRAPI_LOADER_TOKEN не знайдено в .env файлі!');
}
if (!module.exports.medusa.password) {
  console.error('⚠ [Config Warning]: MEDUSA_LOADER_PASSWORD не знайдено в .env файлі!');
}
