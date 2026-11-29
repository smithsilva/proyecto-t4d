const supabase = require("../config/supabase");
const { resolver } = require("../utils/db");

const obtenerSucursalesService = async () =>
  resolver(await supabase.from("sucursales").select("*").order("id_sucursal", { ascending: true }));

const obtenerSucursalPorIdService = async (id) => {
  const { data, error } = await supabase
    .from("sucursales")
    .select("*")
    .eq("id_sucursal", id)
    .single();
  if (error || !data) throw new Error("Sucursal no encontrada");
  return data;
};

const crearSucursalService = async (sucursal) =>
  resolver(await supabase.from("sucursales").insert([sucursal]).select());

const actualizarSucursalService = async (id, sucursal) =>
  resolver(await supabase.from("sucursales").update(sucursal).eq("id_sucursal", id).select());

const actualizarParcialSucursalService = async (id, datos) =>
  resolver(await supabase.from("sucursales").update(datos).eq("id_sucursal", id).select());

const eliminarSucursalService = async (id) => {
  resolver(await supabase.from("sucursales").delete().eq("id_sucursal", id));
  return true;
};

module.exports = {
  obtenerSucursalesService,
  obtenerSucursalPorIdService,
  crearSucursalService,
  actualizarSucursalService,
  actualizarParcialSucursalService,
  eliminarSucursalService,
};