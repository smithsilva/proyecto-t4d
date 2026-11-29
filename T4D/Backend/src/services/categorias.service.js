const supabase = require("../config/supabase");
const { resolver } = require("../utils/db");

const obtenerCategorias = async () =>
  resolver(await supabase.from("categorias").select("*").order("id_categoria", { ascending: true }));

const agregarCategoria = async (categoria) =>
  resolver(await supabase.from("categorias").insert([categoria]).select());

const editarCategoria = async (id, categoria) =>
  resolver(await supabase.from("categorias").update(categoria).eq("id_categoria", id).select());

const actualizarParcialCategoria = async (id, datos) =>
  resolver(await supabase.from("categorias").update(datos).eq("id_categoria", id).select());

const eliminarCategoria = async (id) => {
  resolver(await supabase.from("categorias").delete().eq("id_categoria", id));
  return true;
};

module.exports = {
  obtenerCategorias,
  agregarCategoria,
  editarCategoria,
  actualizarParcialCategoria,
  eliminarCategoria,
};