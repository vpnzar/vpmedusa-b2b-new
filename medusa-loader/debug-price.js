const axios = require('axios');
const config = require('./config');

const BASE_URL = (config.medusa?.baseURL || 'http://localhost:9000').trim();

(async () => {
  try {
    const auth = await axios.post(`${BASE_URL}/auth/user/emailpass`, {
      email: config.medusa.email,
      password: config.medusa.password
    });
    const token = auth.data?.token;
    const headers = { Authorization: `Bearer ${token}` };

    const regions = await axios.get(`${BASE_URL}/admin/regions?limit=20`, { headers });
    console.log('=== REGIONS ===');
    for (const r of regions.data.regions) {
      console.log(JSON.stringify({ id: r.id, name: r.name, currency_code: r.currency_code, countries: r.countries?.map(c=>c.iso_2) }));
    }

    const prod = await axios.get(`${BASE_URL}/admin/products?q=EPH0100123&fields=id,title,*variants,*variants.prices`, { headers });
    console.log('=== PRODUCT ===');
    console.log(JSON.stringify(prod.data.products?.[0], null, 2));
  } catch (err) {
    console.error('ERROR:', err.response?.status, err.response?.data || err.message);
  }
})();
