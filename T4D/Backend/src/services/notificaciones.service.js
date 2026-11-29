const supabase = require("../config/supabase");
const { resolver } = require("../utils/db");

// Mapeo id_rol (numérico, viene del token JWT) -> nombre de rol tal como se
// guarda en la columna rol_destino de la tabla notificaciones.
// 1 = Admin, 2 = Contadora, 3 = Gerente, 4 = Mecanico
const ROLES_POR_ID = {
  1: "Admin",
  2: "Contadora",
  3: "Gerente",
  4: "Mecanico",
};

// =====================================
// LECTURA
// =====================================

const obtenerNotificacionesPorRol = async (idRol) => {
  const rolNombre = ROLES_POR_ID[idRol];

  if (!rolNombre) {
    const err = new Error("Rol no reconocido");
    err.status = 400;
    throw err;
  }

  return resolver(
    await supabase
      .from("notificaciones")
      .select("*")
      .eq("rol_destino", rolNombre)
      .order("fecha", { ascending: false })
  );
};

// =====================================
// MARCAR LEÍDA
// =====================================

const marcarNotificacionLeida = async (id) => {
  const { data, error } = await supabase
    .from("notificaciones")
    .update({ leido: true })
    .eq("id_notificacion", id)
    .select()
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Notificación no encontrada");
  }

  return data;
};

// =====================================
// CREACIÓN (uso interno)
// =====================================

const crearNotificacion = async ({
  titulo,
  descripcion,
  rol_destino,
  id_usuario = null,
  id_asignacion = null,
}) => {
  const { data, error } = await supabase
    .from("notificaciones")
    .insert([
      {
        titulo,
        descripcion,
        rol_destino,
        id_usuario,
        id_asignacion,
        leido: false,
        fecha: new Date().toISOString(),
      },
    ])
    .select()
    .single();

  if (error) {
    // No relanzamos: una notificación fallida no debería tumbar la operación principal
    console.error("ERROR CREAR NOTIFICACION:", error.message);
    return undefined;
  }
  return data;
};

// Envía la misma notificación a varios roles a la vez (broadcast)
const crearNotificacionBroadcast = async ({ titulo, descripcion, roles }) => {
  const filas = roles.map((rol) => ({
    titulo,
    descripcion,
    rol_destino: rol,
    leido: false,
    fecha: new Date().toISOString(),
  }));

  return resolver(await supabase.from("notificaciones").insert(filas).select());
};

module.exports = {
  ROLES_POR_ID,
  obtenerNotificacionesPorRol,
  marcarNotificacionLeida,
  crearNotificacion,
  crearNotificacionBroadcast,
};