const supabase = require("../config/supabase");
const { resolver } = require("../utils/db");

// =====================================
// GET
// =====================================
const obtenerMovimientosService = async () =>
  resolver(
    await supabase
      .from("movimientos_inventario")
      .select(
        "id_movimiento, fecha_movimiento, tipo_movimiento, cantidad, observacion, productos ( id_producto, nombre_producto ), usuarios ( id_usuario, username )"
      )
      .order("fecha_movimiento", { ascending: false })
  );

// =====================================
// POST
// =====================================
const crearMovimientoService = async (movimiento) =>
  resolver(await supabase.from("movimientos_inventario").insert([movimiento]).select());

module.exports = {
  obtenerMovimientosService,
  crearMovimientoService,
};