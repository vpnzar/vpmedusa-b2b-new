export default {
  routes: [
    {
      method: 'POST',
      path: '/products/import-catalog',
      handler: 'api::product.product.importCatalog',
      config: { auth: false, policies: [], middlewares: [] },
    },
    {
      method: 'POST',
      path: '/products/:documentId/set-categories',
      handler: 'api::product.product.setCategories',
      config: { auth: false, policies: [], middlewares: [] },
    },
    {
      method: 'GET',
      path: '/products',
      handler: 'api::product.product.find',
      config: { auth: false },
    },
    {
      method: 'GET',
      path: '/products/:id',
      handler: 'api::product.product.findOne',
      config: { auth: false },
    },
    {
      method: 'POST',
      path: '/products',
      handler: 'api::product.product.create',
      config: { auth: false },
    },
    {
      method: 'PUT',
      path: '/products/:id',
      handler: 'api::product.product.update',
      config: { auth: false },
    },
  ],
};
