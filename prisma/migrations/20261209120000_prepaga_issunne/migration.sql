-- Agrega ISSUNNE al catálogo de coberturas.
INSERT INTO "Prepaga" ("id", "nombre", "nombreCompleto") VALUES
    (gen_random_uuid()::text, 'ISSUNNE', 'ISSUNNE')
ON CONFLICT ("nombre") DO NOTHING;
