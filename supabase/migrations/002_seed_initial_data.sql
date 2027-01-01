-- ============================================================================
-- MIRTA COSMÉTICA - SEED INICIAL DE DATOS + POLÍTICAS DE STORAGE
-- Ejecutar después de 001_initial_schema.sql (100% idempotente)
-- ============================================================================

-- 1. Configuración Global de la Tienda
INSERT INTO public.store_settings (
  id, brand_name, tagline, transfer_discount_percent, free_shipping_threshold,
  bank_name, bank_holder, bank_cbu, bank_alias, whatsapp_number,
  instagram_handle, correo_argentino_mode, discreet_shipping_notice
) VALUES (
  1,
  'Mirta Cosmética',
  'Lencería de autor & Skin Care consciente',
  15.00,
  65000.00,
  'Banco Galicia / Mercado Pago',
  'Mirta Cosmética',
  '0070000030004012345678',
  'MIRTA.COSMETICA.MP',
  '5491123456789',
  '@mirtacosmetica',
  'hybrid',
  'Todos nuestros pedidos de lencería se despachan por Correo Argentino en paquetes 100% discretos y sellados, sin logotipos ni referencias al contenido en el exterior.'
) ON CONFLICT (id) DO NOTHING;

-- 2. Categorías
INSERT INTO public.categories (id, name, slug, description, image_url, product_type, display_order) VALUES
  ('11111111-1111-4111-8111-111111111101', 'Lencería de Autor', 'lenceria', 'Conjuntos de encaje francés, bodys de tul bordado y piezas de satén diseñadas para realzar tu silueta con comodidad.', 'https://images.unsplash.com/photo-1582533561751-ef6f6ab93a2e?auto=format&fit=crop&w=1000&q=85', 'lingerie', 1),
  ('11111111-1111-4111-8111-111111111102', 'Skin Care Consciente', 'skincare', 'Fórmulas dermatológicas con activos botánicos, ácido hialurónico, niacinamida y extracto de rosa damascena.', 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=1000&q=85', 'skincare', 2),
  ('11111111-1111-4111-8111-111111111103', 'Kits & Rituales', 'kits', 'Rutinas completas de rostro y sets exclusivos de noche que combinan cuidado de la piel y lencería con descuento especial.', 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=1000&q=85', 'bundle', 3)
ON CONFLICT (slug) DO NOTHING;

-- 3. Zonas Tarifarias Correo Argentino
INSERT INTO public.shipping_zones (id, name, provinces, home_delivery_price, branch_pickup_price, extra_kg_price, estimated_days, is_active) VALUES
  ('22222222-2222-4222-8222-222222222201', 'Zona 1 · CABA y GBA (Correo Argentino Regional)', ARRAY['Ciudad Autónoma de Buenos Aires', 'Buenos Aires (GBA)'], 6200, 4300, 1200, '2 a 4 días hábiles', true),
  ('22222222-2222-4222-8222-222222222202', 'Zona 2 · Interior PBA, Córdoba, Santa Fe, Entre Ríos y La Pampa', ARRAY['Buenos Aires (Interior)', 'Córdoba', 'Santa Fe', 'Entre Ríos', 'La Pampa'], 7900, 5400, 1500, '3 a 5 días hábiles', true),
  ('22222222-2222-4222-8222-222222222203', 'Zona 3 · Cuyo, NOA y NEA (Correo Argentino Nacional)', ARRAY['Mendoza', 'San Juan', 'San Luis', 'Tucumán', 'Salta', 'Jujuy', 'Santiago del Estero', 'Catamarca', 'La Rioja', 'Misiones', 'Corrientes', 'Chaco'], 9200, 6500, 1800, '4 a 6 días hábiles', true),
  ('22222222-2222-4222-8222-222222222204', 'Zona 4 · Patagonia (Neuquén, Río Negro, Chubut, Santa Cruz, TDF)', ARRAY['Neuquén', 'Río Negro', 'Chubut', 'Santa Cruz', 'Tierra del Fuego'], 10800, 7600, 2200, '5 a 7 días hábiles', true)
ON CONFLICT (id) DO NOTHING;

-- 4. Cupones Iniciales
INSERT INTO public.coupons (id, code, description, discount_type, discount_value, min_purchase_amount, max_uses, used_count, expires_at, is_active) VALUES
  ('33333333-3333-4333-8333-333333333301', 'MIRTA10', '10% de descuento en toda la tienda', 'percentage', 10, 25000, 200, 0, '2027-12-31T23:59:59Z', true),
  ('33333333-3333-4333-8333-333333333302', 'BIENVENIDA15', '15% OFF en tu primera compra de Kits o Lencería', 'percentage', 15, 45000, 100, 0, '2027-12-31T23:59:59Z', true)
ON CONFLICT (code) DO NOTHING;

-- 5. Productos Base (Ejemplos iniciales listos con UUIDs reales)
INSERT INTO public.products (
  id, name, slug, short_description, description, category_id, product_type,
  base_price, compare_at_price, weight_grams, is_active, is_featured, low_stock_threshold,
  skin_types, routine_step, key_ingredients, size_guide_type, fabric_composition, care_instructions, discreet_shipping_badge
) VALUES
  (
    '44444444-4444-4444-8444-444444444401',
    'Conjunto Amélie en Puntilla Francesa & Tul',
    'conjunto-amelie-puntilla-francesa',
    'Bralette de puntilla elastizada con arco suave y colaless regulable con breteles satinados.',
    'El Conjunto Amélie es el ícono de Mirta Cosmética. Confeccionado en puntilla elastizada de tacto ultra suave y microtul translúcido, ofrece soporte natural sin sacrificar comodidad.',
    '11111111-1111-4111-8111-111111111101',
    'lingerie',
    34900, 42000, 180, true, true, 4,
    '{}', NULL, '{}', 'conjuntos',
    '88% Poliamida de tacto sedoso, 12% Elastano. Refuerzo íntimo 100% Algodón Pima.',
    'Lavar a mano con agua fría y jabón neutro. Secar a la sombra.',
    true
  ),
  (
    '44444444-4444-4444-8444-444444444402',
    'Sérum Glow Rosé · Ácido Hialurónico 2% + Niacinamida 10%',
    'serum-glow-rose-hialuronico-niacinamida',
    'Concentrado hidratante y luminoso con ácido hialurónico multi-peso y niacinamida.',
    'Fórmula dermatológica libre de parabenos y fragancias sintéticas. Combina Ácido Hialurónico de triple peso molecular con Niacinamida al 10% y agua floral de Rosa Damascena.',
    '11111111-1111-4111-8111-111111111102',
    'skincare',
    26500, 31000, 150, true, true, 5,
    ARRAY['Todo tipo', 'Sensible', 'Mixta', 'Seca'], '3. Sérum Tratamiento',
    ARRAY['Ácido Hialurónico 2%', 'Niacinamida 10%', 'Extracto de Rosa Damascena', 'Pantenol B5'],
    'none', NULL, NULL, false
  ),
  (
    '44444444-4444-4444-8444-444444444403',
    'Ritual Completo Mirta · Conjunto Amélie + Sérum Glow Rosé + Crema Silk',
    'ritual-completo-mirta-lenceria-skincare',
    'Set exclusivo que reúne nuestro conjunto estrella y la rutina facial hidratante con descuento.',
    'Pensado para regalarte o regalar una experiencia completa de autocuidado. Incluye Conjunto Amélie a elección, Sérum Glow Rosé 30ml y Crema Reparadora Silk Ceramidas.',
    '11111111-1111-4111-8111-111111111103',
    'bundle',
    74900, 92000, 480, true, true, 3,
    ARRAY['Todo tipo', 'Sensible', 'Seca'], 'Ritual Completo',
    ARRAY['Ácido Hialurónico 2%', 'Niacinamida 10%', 'Ceramidas Vegetales'],
    'conjuntos',
    '88% Poliamida, 12% Elastano + Cosmética dermatológica cruelty-free.',
    'Empaque de regalo 100% discreto por fuera.',
    true
  )
ON CONFLICT (slug) DO NOTHING;

-- 6. Variantes Iniciales
INSERT INTO public.product_variants (id, product_id, sku, size, color_name, color_hex, stock) VALUES
  ('55555555-5555-4555-8555-555555555501', '44444444-4444-4444-8444-444444444401', 'MC-AME-85-ROS', '85 (S)', 'Rosa Pastel', '#F4B8C8', 8),
  ('55555555-5555-4555-8555-555555555502', '44444444-4444-4444-8444-444444444401', 'MC-AME-90-ROS', '90 (M)', 'Rosa Pastel', '#F4B8C8', 12),
  ('55555555-5555-4555-8555-555555555503', '44444444-4444-4444-8444-444444444401', 'MC-AME-95-NEG', '95 (L)', 'Negro Editorial', '#111111', 6),
  ('55555555-5555-4555-8555-555555555504', '44444444-4444-4444-8444-444444444402', 'MC-SER-GLOW-30', '30 ml', 'Fórmula Rosé', '#FCE7F3', 18),
  ('55555555-5555-4555-8555-555555555505', '44444444-4444-4444-8444-444444444403', 'MC-KIT-RIT-90', 'Talle 90 (M) + Rutina', 'Rosa Pastel', '#F4B8C8', 5)
ON CONFLICT (sku) DO NOTHING;

-- 7. Imágenes Iniciales
INSERT INTO public.product_images (id, product_id, url, alt_text, display_order) VALUES
  ('66666666-6666-4666-8666-666666666601', '44444444-4444-4444-8444-444444444401', 'https://images.unsplash.com/photo-1582533561751-ef6f6ab93a2e?auto=format&fit=crop&w=1000&q=85', 'Conjunto Amélie en Puntilla Rosa Pastel', 1),
  ('66666666-6666-4666-8666-666666666602', '44444444-4444-4444-8444-444444444402', 'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=1000&q=85', 'Sérum Glow Rosé 30ml Mirta Cosmética', 1),
  ('66666666-6666-4666-8666-666666666603', '44444444-4444-4444-8444-444444444403', 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=1000&q=85', 'Ritual Completo Mirta Cosmética', 1)
ON CONFLICT (id) DO NOTHING;

-- 8. Políticas RLS del Bucket 'products' en Supabase Storage
DROP POLICY IF EXISTS "Public read product images" ON storage.objects;
CREATE POLICY "Public read product images"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'products');

DROP POLICY IF EXISTS "Admin upload product images" ON storage.objects;
CREATE POLICY "Admin upload product images"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'products' AND public.is_admin());

DROP POLICY IF EXISTS "Admin delete product images" ON storage.objects;
CREATE POLICY "Admin delete product images"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'products' AND public.is_admin());
