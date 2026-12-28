-- Datos de ejemplo para probar el conector PostgreSQL (solo lectura).
CREATE TABLE IF NOT EXISTS users (
  id serial PRIMARY KEY,
  name text,
  email text
);

INSERT INTO users (name, email) VALUES
  ('Ada Lovelace', 'ada@example.com'),
  ('Alan Turing', 'alan@example.com'),
  ('Grace Hopper', 'grace@example.com')
ON CONFLICT DO NOTHING;
