const supabase = require("../config/supabase");
const { resolver } = require("../utils/db");

// =====================================
// PRODUCTOS
// =====================================

const obtenerProductos = async () =>
  resolver(
    await supabase
      .from("productos")
      .select("id_producto, nombre_producto, precio_actual, activo")
      .order("nombre_producto", { ascending: true })
  );

// Crea un producto nuevo y registra el precio inicial en el historial.
// Supabase no tiene transacciones desde el cliente: si falla el historial,
// se borra el producto recién creado para no dejarlo a medias.
const crearProducto = async ({ nombre_producto, precio_inicial, motivo }) => {
  const [producto] = resolver(
    await supabase
      .from("productos")
      .insert([{ nombre_producto, precio_actual: precio_inicial, activo: true }])
      .select()
  );

  const { error } = await supabase.from("historial_precios").insert([
    {
      id_producto: producto.id_producto,
      precio_anterior: 0,
      precio_nuevo: precio_inicial,
      motivo: motivo || "Creación de producto",
      fecha_cambio: new Date().toISOString(),
    },
  ]);

  if (error) {
    console.error("ERROR CREAR PRODUCTO:", error);
    await supabase.from("productos").delete().eq("id_producto", producto.id_producto);
    throw new Error(error.message);
  }

  return producto;
};

// Edita nombre y/o precio. Si el precio cambia, exige motivo y registra historial.
const editarProducto = async (id, { nombre_producto, precio_nuevo, motivo }) => {
  const { data: productoActual } = await supabase
    .from("productos")
    .select("id_producto, nombre_producto, precio_actual")
    .eq("id_producto", id)
    .single();

  if (!productoActual) {
    const err = new Error("Producto no encontrado");
    err.status = 404;
    throw err;
  }

  const precioAnterior = Number(productoActual.precio_actual);
  const precioNumero = precio_nuevo !== undefined ? Number(precio_nuevo) : precioAnterior;
  const cambioPrecio = precio_nuevo !== undefined && precioNumero !== precioAnterior;
  const cambioNombre =
    nombre_producto !== undefined && nombre_producto !== productoActual.nombre_producto;

  if (cambioPrecio && !motivo) {
    const err = new Error("El motivo es obligatorio cuando cambia el precio");
    err.status = 400;
    throw err;
  }

  const updates = {};
  if (cambioNombre) updates.nombre_producto = nombre_producto;
  if (cambioPrecio) updates.precio_actual = precioNumero;

  if (Object.keys(updates).length === 0) {
    return productoActual;
  }

  const [productoActualizado] = resolver(
    await supabase.from("productos").update(updates).eq("id_producto", id).select()
  );

  if (cambioPrecio) {
    const { error } = await supabase.from("historial_precios").insert([
      {
        id_producto: id,
        precio_anterior: precioAnterior,
        precio_nuevo: precioNumero,
        motivo,
        fecha_cambio: new Date().toISOString(),
      },
    ]);

    if (error) {
      console.error("ERROR EDITAR PRODUCTO:", error);
      // Revierte el cambio para no dejar el precio modificado sin historial
      await supabase
        .from("productos")
        .update({ nombre_producto: productoActual.nombre_producto, precio_actual: precioAnterior })
        .eq("id_producto", id);
      throw new Error(error.message);
    }
  }

  return productoActualizado;
};

const cambiarEstadoProducto = async (id, activo) => {
  const data = resolver(
    await supabase.from("productos").update({ activo }).eq("id_producto", id).select()
  );
  if (!data || data.length === 0) {
    const err = new Error("Producto no encontrado");
    err.status = 404;
    throw err;
  }
  return data[0];
};

const eliminarProducto = async (id) => {
  const { error } = await supabase.from("productos").delete().eq("id_producto", id);

  if (error) {
    // Violación de llave foránea
    if (error.code === "23503") {
      const err = new Error(
        "No se puede eliminar: el producto tiene historial de precios asociado. Desactívalo en su lugar."
      );
      err.status = 409;
      throw err;
    }
    throw new Error(error.message);
  }
  return true;
};

// =====================================
// HISTORIAL DE PRECIOS
// =====================================

const obtenerHistorial = async () =>
  resolver(
    await supabase.from("historial_precios").select("*").order("id_historial", { ascending: false })
  );

const obtenerHistorialPorProducto = async (idProducto) =>
  resolver(
    await supabase
      .from("historial_precios")
      .select("*")
      .eq("id_producto", idProducto)
      .order("id_historial", { ascending: false })
  );

const eliminarRegistroHistorial = async (id) => {
  resolver(await supabase.from("historial_precios").delete().eq("id_historial", id));
  return true;
};

module.exports = {
  obtenerProductos,
  crearProducto,
  editarProducto,
  cambiarEstadoProducto,
  eliminarProducto,
  obtenerHistorial,
  obtenerHistorialPorProducto,
  eliminarRegistroHistorial,
};