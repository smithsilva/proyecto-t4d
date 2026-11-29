const supabase = require("../config/supabase");
const { resolver } = require("../utils/db");

const obtenerProveedores = async () =>
  resolver(await supabase.from("proveedores").select("*").order("id_proveedor", { ascending: true }));

const agregarProveedor = async (proveedor) =>
  resolver(await supabase.from("proveedores").insert([proveedor]).select());

const actualizarProveedor = async (id, proveedor) =>
  resolver(await supabase.from("proveedores").update(proveedor).eq("id_proveedor", id).select());

const actualizarParcialProveedor = async (id, datos) =>
  resolver(await supabase.from("proveedores").update(datos).eq("id_proveedor", id).select());

const eliminarProveedor = async (id) => {
  resolver(await supabase.from("proveedores").delete().eq("id_proveedor", id));
};

module.exports = {
  obtenerProveedores,
  agregarProveedor,
  actualizarProveedor,
  actualizarParcialProveedor,
  eliminarProveedor,
};