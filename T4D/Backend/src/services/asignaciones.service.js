const supabase = require("../config/supabase");
const { resolver } = require("../utils/db");

const obtenerAsignaciones = async () => {
  const asignaciones = resolver(
    await supabase
      .from("asignaciones_tareas")
      .select("*")
      .order("fecha_asignacion", { ascending: false })
  );

  const ids = [...new Set(asignaciones.map((a) => a.id_mecanico))].filter(
    (id) => id !== null && id !== undefined
  );

  let usuarios = [];
  if (ids.length) {
    usuarios = resolver(
      await supabase.from("usuarios").select("id_usuario, username").in("id_usuario", ids)
    );
  }

  const usuariosMap = Object.fromEntries(usuarios.map((u) => [u.id_usuario, u]));

  return asignaciones.map((a) => ({
    ...a,
    usuarios: usuariosMap[a.id_mecanico] || null,
  }));
};

module.exports = { obtenerAsignaciones };