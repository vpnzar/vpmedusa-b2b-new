import { Core } from '@strapi/strapi';
import fs from 'fs';
import path from 'path';

async function uploadToStrapi(strapi, imagePath, article) {
  try {
    const stats = fs.statSync(imagePath);
    const uploadService = strapi.plugin('upload').service('upload');

    const existingFiles = await uploadService.fetchAll({
      filters: { name: article }
    });

    if (existingFiles.length > 0) return existingFiles[0];

    const extension = path.extname(imagePath).toLowerCase();
    const mimeType = extension.includes('png') ? 'image/png' : 'image/jpeg';

    return await uploadService.upload({
      data: { fileInfo: { name: article, alternativeText: article } },
      files: {
        path: imagePath,
        name: `${article}${extension}`,
        type: mimeType,
        size: stats.size,
      },
    });
  } catch (err) {
    strapi.log.error(`❌ Помилка завантаження фото ${article}: ${err.message}`);
    return null;
  }
}

export default {
  register() {},

  async bootstrap({ strapi }: { strapi: Core.Strapi }) {
    const jsonPath = '/srv/Medusa_Content/json/catalog_test.json';
    const imagesDir = '/srv/Medusa_Content/images';

    if (!fs.existsSync(jsonPath)) {
      strapi.log.error(`❌ JSON не знайдено: ${jsonPath}`);
      return;
    }

    try {
      // 1. Читаємо список усіх файлів у папці images ОДИН раз
      if (!fs.existsSync(imagesDir)) {
        strapi.log.error(`❌ Папка з фото відсутня: ${imagesDir}`);
        return;
      }

      const allFilesOnDisk = fs.readdirSync(imagesDir);
      strapi.log.info(`🧐 Діагностика: у папці знайдено ${allFilesOnDisk.length} файлів.`);
      
      // Виведемо перші 3 файли для тесту розширень (можна видалити потім)
      if (allFilesOnDisk.length > 0) {
        strapi.log.info(`Приклад файлів на диску: ${allFilesOnDisk.slice(0, 3).join(', ')}`);
      }

      const fileData = JSON.parse(fs.readFileSync(jsonPath, 'utf-8'));
      const catalog = fileData.catalog || fileData;

      strapi.log.info(`🚀 Починаємо синхронізацію ${catalog.length} товарів...`);

      for (const item of catalog) {
        const article = String(item.article).trim(); // Прибираємо зайві пробіли
        let imageId = null;

        // 2. Шукаємо файл у нашому масиві (ігноруємо регістр назви та розширення)
        const foundFileName = allFilesOnDisk.find(f => 
          f.toLowerCase().startsWith(article.toLowerCase() + '.')
        );

        if (foundFileName) {
          const fullPath = path.join(imagesDir, foundFileName);
          strapi.log.info(`📸 Знайдено відповідність: ${foundFileName} для артикула ${article}`);
          
          const uploadedFile = await uploadToStrapi(strapi, fullPath, article);
          if (uploadedFile) imageId = (uploadedFile as any).id;
        } else {
          strapi.log.warn(`⚠️ Файл для артикула [${article}] не знайдено серед наявних на диску.`);
        }

        // 3. Створення/Оновлення (припускаємо, що категорія 'Asfora' вже існує)
        const category = await strapi.documents('api::category.category').findFirst({
           filters: { name: 'Asfora' } as any
        });

        const productData = {
          article: article,
          title: item.title,
          price: parseFloat(item.price) || 0,
          description: item.title,
          metadata: item.params,
          categories: category ? [category.id] : [],
          image: imageId,
          publishedAt: new Date(),
        };

        const existing = await strapi.documents('api::product.product').findFirst({
          filters: { article: article } as any
        });

        if (existing) {
          await strapi.documents('api::product.product').update({
            documentId: existing.documentId,
            data: productData,
          });
        } else {
          await strapi.documents('api::product.product').create({
            data: productData,
          });
        }
      }
      strapi.log.info('🏁 Готово! Перевіряй адмінку.');
    } catch (error) {
      strapi.log.error(`💥 Критична помилка: ${error.message}`);
    }
  },
};