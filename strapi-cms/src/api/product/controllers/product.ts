import { factories } from '@strapi/strapi';
import axios from 'axios';
import fs from 'fs';
import path from 'path';
import os from 'os';

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function uploadToStrapi(imageUrl: string, fileName: string, strapi: any) {
  let tmpFilePath = '';
  try {
    const response = await axios.get(imageUrl, {
      responseType: 'arraybuffer',
      timeout: 20000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
        'Referer': 'https://www.se.com/'
      }
    });

    const buffer = Buffer.from(response.data);
    const ext = path.extname(imageUrl).split('?')[0] || '.png';
    tmpFilePath = path.join(os.tmpdir(), `${fileName}${ext}`);
    fs.writeFileSync(tmpFilePath, buffer);

    const fileEntity = {
      filepath: tmpFilePath,
      originalFilename: `${fileName}${ext}`,
      mimetype: response.headers['content-type'] || 'image/png',
      size: buffer.length,
    };

    const uploadedFiles = await strapi.plugin('upload').service('upload').upload({
      data: { fileInfo: { name: fileName, alternativeText: fileName } },
      files: fileEntity,
    });

    if (fs.existsSync(tmpFilePath)) fs.unlinkSync(tmpFilePath);
    return uploadedFiles && uploadedFiles.length > 0 ? uploadedFiles[0] : null;
  } catch (error: any) {
    strapi.log.error(`Помилка фото ${fileName}: ${error.message}`);
    return null;
  }
}

export default factories.createCoreController('api::product.product' as any, ({ strapi }) => ({
  // Обхідний шлях: REST API через documents()/entityService блокує запис у
  // manyToMany relation "categories" з помилкою "Invalid key categories".
  // strapi.db.query() працює напряму через ORM і обходить цю валідацію.
  // db.query очікує внутрішні числові id, тому конвертуємо documentId -> id.
  async setCategories(ctx) {
    const { documentId } = ctx.params;
    const { categoryIds } = ctx.request.body; // масив documentId категорій (рядки)

    if (!Array.isArray(categoryIds)) {
      return ctx.badRequest('categoryIds має бути масивом');
    }

    try {
      const cats = await strapi.db.query('api::category.category').findMany({
        where: { documentId: { $in: categoryIds } },
        select: ['id'],
      });
      const numericIds = cats.map((c: any) => c.id);

      // У Strapi v5 (Draft & Publish) один documentId може відповідати ДВОМ рядкам 
      // (чернетка + опублікований) — оновлюємо обидва, інакше каталог бачить
      // зв'язок лише в одній із версій товару.
      const productRows = await strapi.db.query('api::product.product').findMany({
        where: { documentId },
        select: ['id'],
      });

      if (productRows.length === 0) {
        return ctx.notFound(`Товар з documentId=${documentId} не знайдено`);
      }

      // ВАЖЛИВО: для many-to-many через db.query() потрібний формат
      // { set: [{id}, ...] } — голий масив чисел мовчки ігнорується без помилки,
      // зв'язок просто не створюється в таблиці-зв'язку.
      for (const row of productRows) {
        await strapi.db.query('api::product.product').update({
          where: { id: row.id },
          data: { categories: { set: numericIds.map((id: number) => ({ id })) } },
        });
      }

      return { status: 'ok', documentId, categoryIds: numericIds, updatedRows: productRows.length };
    } catch (err: any) {
      strapi.log.error(`setCategories error: ${err.message}`);
      return ctx.internalServerError(err.message);
    }
  },

  async importCatalog(ctx) {
    try {
      strapi.log.info('=== ЗАПУСК ІМПОРТУ (Бронебійний варіант) ===');
      const { catalog } = ctx.request.body;

      if (!catalog || !Array.isArray(catalog)) return ctx.badRequest('Каталог пустий');

      const docService = (strapi as any).documents('api::product.product');
      const catService = (strapi as any).documents('api::category.category');

      for (const item of catalog) {
        const imageField = item.params?.find((p: any) => p.name === "Зображення");
        const imageUrl = imageField ? imageField.value : null;
        let uploadedImage = null;
        if (imageUrl?.startsWith('http')) {
          uploadedImage = await uploadToStrapi(imageUrl, item.article, strapi);
          await delay(500);
        }

        const catName = item.params?.find((p: any) => p.name === "Група продукції")?.value;
        let catDocumentId = null;
        if (catName) {
          const cat = await catService.findFirst({ filters: { name: { $eq: catName } } });
          if (cat) catDocumentId = cat.documentId;
        }

        const productData = {
          title: item.title,
          article: item.article,
          price: parseFloat(item.price) || 0,
          metadata: item.params,
          publishedAt: new Date(),
          main_image: uploadedImage ? uploadedImage.id : null,
        };

        const existing = await docService.findFirst({ filters: { article: item.article } });

        if (existing) {
          strapi.log.info(`Оновлення: ${item.article}`);
          await docService.update({ documentId: existing.documentId, data: productData });

          if (catDocumentId) {
            await strapi.db.query('api::product.product').update({
              where: { documentId: existing.documentId },
              data: { categories: [catDocumentId] }
            });
          }
        } else {
          strapi.log.info(`Створення: ${item.article}`);
          const newProduct = await docService.create({ data: productData });

          if (catDocumentId) {
            await strapi.db.query('api::product.product').update({
              where: { documentId: newProduct.documentId },
              data: { categories: [catDocumentId] }
            });
          }
        }
      }
      return { status: 'ok', processed: catalog.length };
    } catch (err: any) {
      strapi.log.error(`Критична помилка: ${err.message}`);
      return ctx.internalServerError(err.message);
    }
  }
}));
