require("dotenv").config();

/**
 * Reemplaza a config/config.json. Usamos JS para poder leer el .env,
 * y así el CLI y la app corren contra la misma URL de base de datos.
 */
const base = {
  url: process.env.DATABASE_URL,
  dialect: "postgres",
  dialectOptions:
    process.env.NODE_ENV === "production"
      ? { ssl: { require: true, rejectUnauthorized: false } }
      : {},
};

module.exports = {
  development: base,
  test: base,
  production: base,
};