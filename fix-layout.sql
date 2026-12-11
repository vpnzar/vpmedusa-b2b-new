UPDATE strapi_core_store_settings
SET value = (value::jsonb || '{"layouts":{"list":["sku","name","price","stock","status","main_image"]}}'::jsonb)::text
WHERE key = 'plugin_content_manager_configuration_content_types::api::product.product';
