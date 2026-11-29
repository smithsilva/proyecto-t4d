// Uso:  node scripts/set-password.js correo@ejemplo.com NuevaClave123
// Cambia la clave del usuario en Supabase Auth.
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env"), quiet: true });
const supabase = require("../src/config/supabase");

(async () => {
  const [email, password] = process.argv.slice(2);

  if (!email || !password) {
    console.log("Uso: node scripts/set-password.js correo@ejemplo.com NuevaClave123");
    process.exit(1);
  }

  const { data, error } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (error) throw error;

  const usuario = data.users.find((u) => u.email && u.email.toLowerCase() === email.toLowerCase());
  if (!usuario) {
    console.log("No existe ningun usuario con ese correo:", email);
    process.exit(1);
  }

  const { error: errorUpdate } = await supabase.auth.admin.updateUserById(usuario.id, { password });
  if (errorUpdate) throw errorUpdate;

  console.log("Clave actualizada para:", usuario.email);
})().catch((e) => {
  console.error("Error:", e.message);
  process.exit(1);
});