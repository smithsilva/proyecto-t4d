// Convierte el { data, error } de Supabase en el dato, o lanza un Error real
// (conservando el code de Postgres, por ejemplo 23503 = llave foránea).
const resolver = ({ data, error }) => {
  if (error) {
    const err = new Error(error.message || "Error de base de datos");
    err.code = error.code;
    throw err;
  }
  return data;
};

module.exports = { resolver };