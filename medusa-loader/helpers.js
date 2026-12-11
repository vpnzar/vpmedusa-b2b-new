// helpers.js - Універсальний інструментарій

// Очищення тексту (використовуй для обох систем)
function normalize(val) {
  if (!val) return null;
  let clean = val.toString().toLowerCase().trim();
  if (clean.includes('|')) clean = clean.split('|')[0].trim();
  if (clean.includes(':')) clean = clean.split(':').pop().trim();
  clean = clean.replace(/\s+/g, ' ').trim();
  return (['-', 'null', ''].includes(clean) || clean.length < 2) ? null : clean;
}

// Форматування назви товару.
// ВАЖЛИВО: артикул у назву НЕ додаємо — він і так показується окремим полем
// (sku) у UI, дублювання виглядає неохайно ("Розетка ..., EPH5000121" +
// окремо ще раз "EPH5000121" поруч). Параметр article лишили в сигнатурі
// для сумісності викликів, але тут він більше не використовується.
function formatTitle(text, article) {
  if (!text) return "";
  let formatted = text.toLowerCase().trim();
  formatted = formatted.charAt(0).toUpperCase() + formatted.slice(1);
  ["Asfora", "Schneider", "Electric", "Sedna"].forEach(w => {
    formatted = formatted.replace(new RegExp(w, "gi"), w);
  });
  return formatted;
}

// SEO-slug (корисно і для Strapi, і для Medusa)
function generateSlug(text) {
  if (!text) return "";
  return text.toString().toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^\wа-яіїє-]+/g, '')
    .replace(/--+/g, '-')
    .replace(/^-+/, '')
    .replace(/-+$/, '');
}

// ── Витяг структурованих атрибутів (Колір / Ступінь захисту / Тип виробу) ──
//
// Джерело Schneider (catalog_test.json) має масив item.params = [{name, type, value}]
// з явними полями "Відтінок кольору" / "Відтінок основного кольору",
// "Ступінь захисту" та "Тип виробу або компоненту". Джерело BAS (catalog.json) —
// плаский об'єкт, ці дані є лише всередині назви товару, тому для нього
// працює резервний розбір за ключовими словами / regex.
//
// ВАЖЛИВО: у JS (не-unicode режим) \b працює лише на ASCII-межах слів і НЕ бачить
// кириличні літери як "word chars" — тому \bсталь\b НІКОЛИ не матче кирилицю.
// Тому тут навмисно НЕ використовуємо \b, а покладаємось на прості підрядки —
// цього достатньо для вузького домену назв електроустановчих виробів.

const COLOR_PATTERNS = [
  { re: /антрацит|антр\.?/i, label: 'Антрацит' },
  { re: /кремов|крем\b|крем(?!ов)/i, label: 'Кремовий' },
  { re: /алюмін|алюм\.?/i, label: 'Алюміній' },
  { re: /бронз/i, label: 'Бронза' },
  { re: /сталь/i, label: 'Сталь' },
  { re: /чорн/i, label: 'Чорний' },
  { re: /біл(ий|ого|а)?/i, label: 'Білий' },
];

// Порядок важливий: конкретніші/довші збіги — перші
const PRODUCT_TYPE_PATTERNS = [
  { re: /мультимедійна розетка|tv\/?sat розетка|комп[’']?ютерна розетка|rj[- ]?45/i, label: 'Розетка мультимедійна' },
  { re: /розетк/i,           label: 'Розетка' },
  { re: /димер|світлорегулятор/i, label: 'Димер' },
  { re: /кнопков|кнопка/i,   label: 'Кнопка' },
  { re: /вимикач/i,          label: 'Вимикач' },
  { re: /рамк/i,             label: 'Рамка' },
  { re: /супорт/i,           label: 'Супорт' },
  { re: /пластрон/i,         label: 'Пластрон' },
  { re: /розп\.?\s*короб|розподільч/i, label: 'Розподільна коробка' },
  { re: /інтерф\.?\s*плат/i, label: 'Інтерфейсна плата' },
  { re: /щит/i,              label: 'Щит' },
];

// Знаходить значення параметра за списком можливих назв у item.params (Schneider-формат)
function getParamValue(item, names) {
  if (!item || !Array.isArray(item.params)) return null;
  const wanted = names.map(n => n.trim().toLowerCase());
  for (const p of item.params) {
    if (p && p.name && wanted.includes(String(p.name).trim().toLowerCase())) {
      const val = normalize(p.value);
      if (val) return val;
    }
  }
  return null;
}

function capitalize(str) {
  if (!str) return str;
  return str.charAt(0).toUpperCase() + str.slice(1);
}

// Колір: спочатку явний параметр Schneider, інакше — розбір назви (BAS)
function extractColor(item) {
  const fromParams = getParamValue(item, ['Відтінок кольору', 'Відтінок основного кольору']);
  if (fromParams) return capitalize(fromParams);

  const text = String(item.name || item.title || '');
  for (const { re, label } of COLOR_PATTERNS) {
    if (re.test(text)) return label;
  }
  return null;
}

// Ступінь захисту: явний параметр Schneider, інакше — IPxx у назві/описі
function extractProtection(item) {
  const fromParams = getParamValue(item, ['Ступінь захисту']);
  if (fromParams) return fromParams.toUpperCase();

  const text = String(item.name || item.title || item.description || '');
  const match = text.match(/IP\s?(\d{2})/i);
  return match ? `IP${match[1]}` : null;
}

// Тип виробу (розетка / вимикач / рамка / кнопка тощо): спочатку явний
// параметр Schneider "Тип виробу або компоненту", інакше — розбір назви (BAS)
function extractProductType(item) {
  const fromParams = getParamValue(item, ['Тип виробу або компоненту', 'Тип виробу']);
  if (fromParams) return capitalize(fromParams);

  const text = String(item.name || item.title || '');
  for (const { re, label } of PRODUCT_TYPE_PATTERNS) {
    if (re.test(text)) return label;
  }
  return null;
}

module.exports = {
  normalize,
  formatTitle,
  generateSlug,
  getParamValue,
  extractColor,
  extractProtection,
  extractProductType,
};
