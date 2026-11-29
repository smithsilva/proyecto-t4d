const supabase = require("../config/supabase");
const { resolver } = require("../utils/db");

const obtenerRoles = async () =>
  resolver(await supabase.from("roles").select("*").order("id_rol", { ascending: true }));

const obtenerRolPorId = async (id) => {
  const { data } = await supabase.from("roles").select("*").eq("id_rol", id).single();
  return data || undefined;
};

const crearRol = async ({ nombre_rol, descripcion, nivel_acceso }) => {
  const data = resolver(
    await supabase.from("roles").insert([{ nombre_rol, descripcion, nivel_acceso }]).select()
  );
  return data[0];
};

const actualizarRol = async (id, { nombre_rol, descripcion, nivel_acceso }) => {
  const data = resolver(
    await supabase
      .from("roles")
      .update({ nombre_rol, descripcion, nivel_acceso })
      .eq("id_rol", id)
      .select()
  );
  return data[0];
};

const eliminarRol = async (id) => {
  resolver(await supabase.from("roles").delete().eq("id_rol", id));
  return true;
};

module.exports = { obtenerRoles, obtenerRolPorId, crearRol, actualizarRol, eliminarRol };