import { BACKEND_URL, BACKEND_KEY } from "../../apiConfig";
import { useState, useEffect } from "react";
import axios from "axios";
import { Eye, Package, X, Plus, Filter, Search, Trash2, Pencil } from "lucide-react";
import { supabase } from "../../supabase/SupabaseClient";
import { notificar, alerta, confirmar } from "../../utils/alertas";

// =====================================================
// CONFIG DEL BACKEND
// =====================================================
// Pon en el .env del frontend (Vite), junto a package.json:
//   VITE_API_URL=http://localhost:5000
//   VITE_API_KEY=pollo
// Despues de crearlo o cambiarlo, reinicia `npm run dev`.
const API_URL    = BACKEND_URL;
const X_API_KEY  = BACKEND_KEY;

// Ponlo en false cuando ya funcione la subida de imágenes.
const DEBUG_UPLOAD = true;

// CAMBIO: busca el token del backend (el de POST /auth/login) en varias
// claves posibles de localStorage/sessionStorage y dentro del objeto "usuario".
// No toca las claves de Supabase (sb-...-auth-token).
const CLAVES_TOKEN = ["token", "authToken", "jwt", "access_token", "accessToken"];

const obtenerToken = () => {
  for (const clave of CLAVES_TOKEN) {
    const valor = localStorage.getItem(clave) || sessionStorage.getItem(clave);
    if (valor && valor !== "null" && valor !== "undefined") {
      return valor.replace(/^"|"$/g, ""); // quita comillas si se guardó con JSON.stringify
    }
  }
  try {
    const u = JSON.parse(localStorage.getItem("usuario") || "null");
    if (u?.token) return u.token;
  } catch {
    /* ignorar */
  }
  return null;
};

const MAX_MB = 5;

// CAMBIO: se indica explicitamente que FK usar entre productos y usuarios.
// Asi PostgREST no devuelve PGRST201 aunque haya mas de una relacion o
// el cache del esquema este desactualizado.
const SELECT_PRODUCTO = `*, usuarios!productos_id_usuario_fkey(id_usuario, username, rol)`;

function Inventario({ usuario }) {
  const [busqueda,        setBusqueda]        = useState("");
  const [filtroEstado,    setFiltroEstado]    = useState("todos");
  const [filtroCategoria, setFiltroCategoria] = useState("todas");
  const [filtroRol,       setFiltroRol]       = useState("todos");
  const [filtroUnidad,    setFiltroUnidad]    = useState("todas");
  const [filtroProveedor, setFiltroProveedor] = useState("todos");
  const [productos,       setProductos]       = useState([]);
  const [categorias,      setCategorias]      = useState([]);
  const [proveedores,     setProveedores]     = useState([]);
  const [verProducto,     setVerProducto]     = useState(null);
  const [editarProducto,  setEditarProducto]  = useState(null);
  const [formEdit,        setFormEdit]        = useState({});
  const [guardando,       setGuardando]       = useState(false);
  const [cargando,        setCargando]        = useState(false);
  const [mostrarCrear,    setMostrarCrear]    = useState(false);
  const [formNuevo,       setFormNuevo]       = useState({
    nombre_producto: "",
    descripcion:     "",
    precio_actual:   "",
    stock_actual:    "",
    unidad_medida:   "",
    codigo_barras:   "",
    id_categoria:    "",
    id_proveedor:    "",
  });
  const [creando, setCreando] = useState(false);

  // --- Imágenes (Cloudinary) ---
  const [archivoNuevo,  setArchivoNuevo]  = useState(null);
  const [previewNuevo,  setPreviewNuevo]  = useState(null);
  const [archivoEdit,   setArchivoEdit]   = useState(null);
  const [previewEdit,   setPreviewEdit]   = useState(null);

  const DORADO           = "#d4a743";
  const DORADO_OSCURO    = "#8c6b3f";
  const DORADO_CLARO     = "#e7c98a";
  const FONDO            = "#f7f1e3";
  const ENCABEZADO       = "#13202e";
  const TEXTO_ENCABEZADO = "#e7c98a";

  useEffect(() => {
    recargar();
    obtenerCategorias();
    obtenerProveedores();
  }, []);

  // Libera las URLs temporales de preview al cambiar/desmontar
  useEffect(() => {
    return () => { if (previewNuevo) URL.revokeObjectURL(previewNuevo); };
  }, [previewNuevo]);

  useEffect(() => {
    return () => { if (previewEdit) URL.revokeObjectURL(previewEdit); };
  }, [previewEdit]);

  // CAMBIO: muestra code/message/details/hint directamente en consola
  const logError = (titulo, error) => {
    console.error(titulo, error?.code, error?.message, error?.details, error?.hint);
  };

  // CAMBIO: obtiene el id del usuario logueado. Primero usa la prop;
  // si falta, lo busca en localStorage y, como ultimo recurso, por correo en la BD.
  const obtenerIdUsuario = async () => {
    if (usuario?.id_usuario) return usuario.id_usuario;

    try {
      const guardado = JSON.parse(localStorage.getItem("usuario") || "null");
      if (guardado?.id_usuario) return guardado.id_usuario;

      const correo = usuario?.correo || guardado?.correo || guardado?.email;
      if (!correo) return null;

      const { data } = await supabase
        .from("usuarios")
        .select("id_usuario")
        .eq("email", correo)
        .single();
      return data?.id_usuario || null;
    } catch {
      return null;
    }
  };

  const recargar = async () => {
    setCargando(true);
    const [{ data: prods, error }, { data: provs }] = await Promise.all([
      supabase
        .from("productos")
        .select(SELECT_PRODUCTO)
        .eq("activo", true)
        .order("created_at", { ascending: false }),
      supabase
        .from("proveedores")
        .select("id_proveedor, nombre_proveedor, nit"),
    ]);
    if (error) { logError("Error al cargar productos:", error); setCargando(false); return; }
    const provsMap = Object.fromEntries((provs || []).map((p) => [p.id_proveedor, p]));
    setProductos((prods || []).map((p) => ({ ...p, proveedores: provsMap[p.id_proveedor] || null })));
    setCargando(false);
  };

  const obtenerCategorias = async () => {
    const { data, error } = await supabase.from("categorias").select("*");
    if (error) { logError("Error al cargar categorías:", error); return; }
    setCategorias(data || []);
  };

  const obtenerProveedores = async () => {
    const { data, error } = await supabase
      .from("proveedores")
      .select("id_proveedor, nombre_proveedor, nit")
      .order("nombre_proveedor");
    if (error) { logError("Error al cargar proveedores:", error); return; }
    setProveedores(data || []);
  };

  // =====================================================
  // CLOUDINARY: subir imagen pasando por el backend
  // =====================================================
  const subirImagen = async (archivo) => {
    const fd = new FormData();
    fd.append("imagen", archivo);

    const headers = {};
    const token = obtenerToken();
    if (token)     headers["Authorization"] = `Bearer ${token}`;
    if (X_API_KEY) headers["x-api-key"]     = X_API_KEY;

    // OJO: el backend monta las rutas en /productos (sin /api)
    const url = `${API_URL}/productos/imagen`;

    if (DEBUG_UPLOAD) {
      console.log("[subirImagen] URL:", url);
      console.log("[subirImagen] Token presente:", !!token, token ? `(${token.slice(0, 12)}...)` : "");
      console.log("[subirImagen] x-api-key presente:", !!X_API_KEY);
      console.log("[subirImagen] Claves en localStorage:", Object.keys(localStorage));
    }

    try {
      const { data } = await axios.post(url, fd, { headers });
      if (DEBUG_UPLOAD) console.log("[subirImagen] Respuesta OK:", data);
      return data.url;
    } catch (e) {
      if (DEBUG_UPLOAD) {
        console.error("[subirImagen] Status:", e?.response?.status);
        console.error("[subirImagen] Respuesta del backend:", e?.response?.data);
      }
      throw e;
    }
  };

  // Valida el archivo elegido y genera el preview
  const seleccionarArchivo = (e, setArchivo, setPreview) => {
    const file = e.target.files?.[0] || null;
    if (!file) { setArchivo(null); setPreview(null); return; }

    if (!file.type.startsWith("image/")) {
      notificar.aviso("Solo se permiten imágenes.");
      e.target.value = "";
      return;
    }
    if (file.size > MAX_MB * 1024 * 1024) {
      notificar.aviso(`La imagen no puede superar los ${MAX_MB} MB.`);
      e.target.value = "";
      return;
    }
    setArchivo(file);
    setPreview(URL.createObjectURL(file));
  };

  // CAMBIO: el alert ahora incluye el código HTTP y el mensaje exacto del backend
  const mensajeErrorImagen = (e) => {
    const status = e?.response?.status;
    const msg    = e?.response?.data?.error || e?.message || "Error desconocido";
    return status
      ? `No se pudo subir la imagen (${status}): ${msg}`
      : `No se pudo subir la imagen: ${msg}`;
  };

  const cerrarCrear = () => {
    setMostrarCrear(false);
    setArchivoNuevo(null);
    setPreviewNuevo(null);
  };

  const cerrarEdicion = () => {
    setEditarProducto(null);
    setArchivoEdit(null);
    setPreviewEdit(null);
  };

  const calcularEstado = (producto) => {
    const actual = parseInt(producto.stock_actual) || 0;
    const minimo = parseInt(producto.stock_minimo) || 10;
    if (actual > minimo * 1.5) return "alto";
    if (actual > minimo)       return "medio";
    return "bajo";
  };

  const getBadgeEstado = (producto) => {
    const estado = calcularEstado(producto);
    const estilos = {
      alto:  { texto: "Stock Alto",  color: "#1f9d55", fondo: "#e3f7e9" },
      medio: { texto: "Stock Medio", color: "#b8860b", fondo: "#fdf3da" },
      bajo:  { texto: "Stock Bajo",  color: "#c0392b", fondo: "#fbe2df" },
    };
    const e = estilos[estado];
    return (
      <span style={{ backgroundColor: e.fondo, color: e.color, fontSize: "12px", fontWeight: 600, padding: "4px 12px", borderRadius: "12px", display: "inline-block" }}>
        {e.texto}
      </span>
    );
  };

  const getBadgeStock = (producto) => {
    const estado = calcularEstado(producto);
    const colores = {
      alto:  { color: "#1f9d55", fondo: "#e3f7e9" },
      medio: { color: "#b8860b", fondo: "#fdf3da" },
      bajo:  { color: "#c0392b", fondo: "#fbe2df" },
    };
    const c = colores[estado];
    return (
      <span style={{ backgroundColor: c.fondo, color: c.color, fontSize: "12px", fontWeight: 700, padding: "4px 12px", borderRadius: "12px", display: "inline-block" }}>
        {producto.stock_actual}
      </span>
    );
  };

  const getBadgeRol = (rol) => {
    if (!rol) return <span className="text-muted">—</span>;
    return <span style={{ color: "#1a1a1a", fontSize: "13px", textTransform: "capitalize" }}>{rol}</span>;
  };

  const normalizar = (texto = "") =>
    texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

  const filtrados = productos.filter((p) => {
    const texto = normalizar(busqueda);
    const matchTexto =
      normalizar(p.nombre_producto || "").includes(texto) ||
      normalizar(String(p.id_producto)).includes(texto) ||
      normalizar(p.descripcion || "").includes(texto) ||
      normalizar(p.codigo_barras || "").includes(texto);
    const estado = calcularEstado(p);
    const matchEstado    = filtroEstado    === "todos" || estado === filtroEstado;
    const matchCategoria = filtroCategoria === "todas" || String(p.id_categoria) === String(filtroCategoria);
    const matchRol       = filtroRol       === "todos" || normalizar(p.usuarios?.rol || "") === normalizar(filtroRol);
    const matchUnidad    = filtroUnidad    === "todas" || normalizar(p.unidad_medida || "") === normalizar(filtroUnidad);
    const matchProveedor = filtroProveedor === "todos" || String(p.id_proveedor) === String(filtroProveedor);
    return matchTexto && matchEstado && matchCategoria && matchRol && matchUnidad && matchProveedor;
  });

  const unidadesDisponibles = Array.from(new Set(productos.map((p) => p.unidad_medida).filter(Boolean)));
  const nombreCategoria = (id) => categorias.find((c) => c.id_categoria == id)?.nombre_categoria || "Sin categoría";

  const abrirEdicion = (p) => {
    setFormEdit({
      nombre_producto: p.nombre_producto || "",
      descripcion:     p.descripcion     || "",
      precio_actual:   p.precio_actual   || "",
      stock_actual:    p.stock_actual    || "",
      unidad_medida:   p.unidad_medida   || "",
      id_categoria:    p.id_categoria    || "",
      id_proveedor:    p.id_proveedor    || "",
    });
    setArchivoEdit(null);
    setPreviewEdit(null);
    setEditarProducto(p);
  };

  const guardarEdicion = async () => {
    if (!editarProducto) return;
    setGuardando(true);

    // 1. Si eligió una imagen nueva, súbela primero
    let urlImagenNueva = null;
    if (archivoEdit) {
      try {
        urlImagenNueva = await subirImagen(archivoEdit);
      } catch (e) {
        console.error("Error al subir imagen:", e);
        alerta({ icon: "error", title: "No se pudo subir la imagen", text: mensajeErrorImagen(e) });
        setGuardando(false);
        return;
      }
    }

    const cambios = {
      nombre_producto: formEdit.nombre_producto,
      descripcion:     formEdit.descripcion,
      stock_actual:    formEdit.stock_actual,
      unidad_medida:   formEdit.unidad_medida,
      id_categoria:    formEdit.id_categoria ? parseInt(formEdit.id_categoria) : null,
      id_proveedor:    formEdit.id_proveedor ? parseInt(formEdit.id_proveedor) : null,
    };
    // Solo tocamos la columna imagen si hay una nueva (así no se borra la actual)
    if (urlImagenNueva) cambios.imagen = urlImagenNueva;

    const { error } = await supabase
      .from("productos")
      .update(cambios)
      .eq("id_producto", editarProducto.id_producto);

    if (error) {
      logError("Error al actualizar producto:", error);
      alerta({ icon: "error", title: "No se pudo guardar el producto", text: `${error.code}: ${error.message}` });
      setGuardando(false);
      return;
    }

    // ← registrar movimiento si el stock cambió
    const stockAnterior = parseInt(editarProducto.stock_actual) || 0;
    const stockNuevo    = parseInt(formEdit.stock_actual) || 0;
    const diferencia    = stockNuevo - stockAnterior;

    if (diferencia !== 0) {
      const idUsuario = await obtenerIdUsuario();
      await supabase.from("movimientos_inventario").insert([{
        id_producto:      editarProducto.id_producto,
        id_usuario:       idUsuario,
        tipo_movimiento:  diferencia > 0 ? "entrada" : "salida",
        cantidad:         Math.abs(diferencia),
        observacion:      "Ajuste de stock desde edición de producto",
        fecha_movimiento: new Date().toISOString(),
      }]);
    }

    const proveedorActualizado = proveedores.find(
      (pv) => pv.id_proveedor === parseInt(formEdit.id_proveedor)
    ) || null;

    setProductos((prev) =>
      prev.map((p) =>
        p.id_producto === editarProducto.id_producto
          ? {
              ...p,
              ...formEdit,
              ...(urlImagenNueva ? { imagen: urlImagenNueva } : {}),
              proveedores: proveedorActualizado,
            }
          : p
      )
    );
    setGuardando(false);
    cerrarEdicion();
  };

  const eliminarProducto = async (p) => {
    const ok = await confirmar({
      title: `¿Eliminar "${p.nombre_producto}"?`,
      text: "Si tiene movimientos o asignaciones asociadas, se desactivará en lugar de borrarse.",
      confirmText: "Sí, eliminar",
      peligro: true,
    });
    if (!ok) return;

    const { error } = await supabase
      .from("productos")
      .delete()
      .eq("id_producto", p.id_producto);

    if (error) {
      // 23503 = tiene movimientos / asignaciones / historial asociados -> borrado lógico
      if (error.code === "23503") {
        const { error: errorUpdate } = await supabase
          .from("productos")
          .update({ activo: false })
          .eq("id_producto", p.id_producto);

        if (errorUpdate) {
          logError("Error al desactivar producto:", errorUpdate);
          alerta({ icon: "error", title: "No se pudo desactivar el producto", text: `${errorUpdate.code}: ${errorUpdate.message}` });
          return;
        }
        notificar.info("Producto desactivado", "Tenía movimientos o asignaciones asociadas, por eso se desactivó en lugar de eliminarse.");
      } else {
        logError("Error al eliminar producto:", error);
        alerta({ icon: "error", title: "No se pudo eliminar el producto", text: `${error.code}: ${error.message}` });
        return;
      }
    }

    setProductos((prev) => prev.filter((item) => item.id_producto !== p.id_producto));
  };

  const crearProducto = async () => {
    if (!formNuevo.nombre_producto.trim()) { notificar.aviso("El nombre del producto es obligatorio."); return; }
    setCreando(true);

    // 1. Subir la imagen (si eligió una)
    let urlImagen = null;
    if (archivoNuevo) {
      try {
        urlImagen = await subirImagen(archivoNuevo);
      } catch (e) {
        console.error("Error al subir imagen:", e);
        alerta({ icon: "error", title: "No se pudo subir la imagen", text: mensajeErrorImagen(e) });
        setCreando(false);
        return;
      }
    }

    // 2. Resolver el usuario que crea el producto
    const idUsuario = await obtenerIdUsuario();
    if (!idUsuario) {
      console.warn("No se pudo determinar id_usuario: el producto se guardará sin usuario.");
    }

    const payload = {
      nombre_producto: formNuevo.nombre_producto,
      activo:          true,
      descripcion:     formNuevo.descripcion  || null,
      precio_actual:   formNuevo.precio_actual || null,
      stock_actual:    formNuevo.stock_actual  || null,
      unidad_medida:   formNuevo.unidad_medida || null,
      codigo_barras:   formNuevo.codigo_barras || null,
      id_categoria:    formNuevo.id_categoria  ? parseInt(formNuevo.id_categoria) : null,
      id_proveedor:    formNuevo.id_proveedor  ? parseInt(formNuevo.id_proveedor) : null,
      id_usuario:      idUsuario,
      imagen:          urlImagen,
    };

    const { data, error } = await supabase
      .from("productos")
      .insert([payload])
      .select(SELECT_PRODUCTO);

    setCreando(false);

    if (error) {
      logError("Error al crear producto:", error);
      alerta({ icon: "error", title: "No se pudo crear el producto", text: `${error.code}: ${error.message}` });
      return;
    }

    if (data && data.length > 0) {
      const productoCreado = data[0];

      const avisos = [];

      // ← movimiento de entrada inicial
      if (formNuevo.stock_actual && parseInt(formNuevo.stock_actual) > 0) {
        const { error: errorMov } = await supabase.from("movimientos_inventario").insert([{
          id_producto:      productoCreado.id_producto,
          id_usuario:       idUsuario,
          tipo_movimiento:  "entrada",
          cantidad:         parseInt(formNuevo.stock_actual),
          observacion:      "Stock inicial al crear producto",
          fecha_movimiento: new Date().toISOString(),
        }]);
        if (errorMov) { logError("Error al registrar movimiento inicial:", errorMov); avisos.push("el movimiento de stock inicial"); }
      }

      // ← registro en historial de precios si tiene precio
      if (formNuevo.precio_actual && parseFloat(formNuevo.precio_actual) > 0) {
        const { error: errorHist } = await supabase.from("historial_precios").insert([{
          id_producto:      productoCreado.id_producto,
          precio_anterior:  0,
          precio_nuevo:     parseFloat(formNuevo.precio_actual),
          motivo:           "Precio inicial al crear producto",
          fecha_cambio:     new Date().toISOString(),
        }]);
        if (errorHist) { logError("Error al registrar precio inicial:", errorHist); avisos.push("el precio inicial en el Historial de Precios"); }
      }

      // ← comprobar que el producto realmente quedó guardado en la base de datos
      const { data: confirmado } = await supabase
        .from("productos")
        .select("id_producto")
        .eq("id_producto", productoCreado.id_producto)
        .maybeSingle();

      if (!confirmado) {
        alerta({ icon: "warning", title: "Revisa el inventario", text: "No se pudo confirmar que el producto quedó guardado. Recarga la página y revisa el inventario." });
      } else if (avisos.length > 0) {
        alerta({ icon: "warning", title: "Producto creado con avisos", text: `El producto se creó, pero no se pudo registrar ${avisos.join(" ni ")}. Avisa al administrador.` });
      } else {
        notificar.exito("Producto creado", `"${productoCreado.nombre_producto}" se agregó al inventario.`);
      }

      // Agregamos el proveedor para que se vea en la tabla sin recargar
      const proveedorCreado = proveedores.find(
        (pv) => pv.id_proveedor === productoCreado.id_proveedor
      ) || null;

      setProductos((prev) => [{ ...productoCreado, proveedores: proveedorCreado }, ...prev]);
    } else {
      recargar();
    }

    setFormNuevo({ nombre_producto: "", descripcion: "", precio_actual: "", stock_actual: "", unidad_medida: "", codigo_barras: "", id_categoria: "", id_proveedor: "" });
    cerrarCrear();
  };

  const labelFiltro = { fontSize: "12px", fontWeight: 600, color: DORADO_OSCURO, marginBottom: "4px", display: "block" };
  const selectStyle = { width: "100%", padding: "9px 12px", marginBottom: 12, borderRadius: 8, border: "1.5px solid #e5e7eb", fontSize: 13, outline: "none", background: "#fafafa", color: "#111827" };
  const inputStyle  = { ...selectStyle };
  const labelStyle  = { fontSize: 12, fontWeight: 600, color: "#374151", display: "block", marginBottom: 4 };

  // Bloque reutilizable: preview + input de archivo
  const campoImagen = ({ previewNueva, imagenActual, onChange }) => (
    <>
      <label style={labelStyle}>Imagen</label>
      {(previewNueva || imagenActual) && (
        <img
          src={previewNueva || imagenActual}
          alt="Vista previa"
          style={{ width: "100%", maxHeight: 160, objectFit: "cover", borderRadius: 10, marginBottom: 8, border: "1px solid #e5e7eb" }}
        />
      )}
      <input type="file" accept="image/*" style={inputStyle} onChange={onChange} />
    </>
  );

  return (
    <div className="p-4" style={{ margin: 0, backgroundColor: FONDO, minHeight: "100vh", width: "100%" }}>

      {/* ENCABEZADO */}
      <div className="d-flex justify-content-between align-items-start flex-wrap mb-4 gap-2 p-4 rounded-4"
        style={{ backgroundColor: "#fffdf8", border: `1px solid ${DORADO_CLARO}`, boxShadow: "0 2px 10px rgba(0,0,0,0.05)" }}>
        <div>
          <h4 className="fw-bold mb-2" style={{ color: "#1a1a1a" }}>
            Gestión de Inventario{" "}
            <span className="fw-normal text-muted" style={{ fontSize: "16px" }}>- Administra productos de vehículos blindados</span>
          </h4>
          <div className="d-flex align-items-center" style={{ gap: "10px" }}>
            <span style={{ height: "2px", width: "70px", background: `linear-gradient(to right, transparent, ${DORADO})`, display: "inline-block" }} />
            <span style={{ color: DORADO, fontSize: "14px" }}>★</span>
            <span style={{ height: "2px", width: "70px", background: `linear-gradient(to left, transparent, ${DORADO})`, display: "inline-block" }} />
          </div>
        </div>
        <button className="btn d-flex align-items-center gap-2 fw-semibold" onClick={() => setMostrarCrear(true)}
          style={{ background: `linear-gradient(135deg, #c9941f, ${DORADO_OSCURO})`, color: "#fff", borderRadius: "8px", padding: "8px 18px 8px 8px", border: "none", boxShadow: "0 3px 12px rgba(140,107,63,0.55)" }}>
          <span className="d-flex align-items-center justify-content-center rounded-circle"
            style={{ width: "24px", height: "24px", backgroundColor: "rgba(255,255,255,0.25)" }}>
            <Plus size={14} />
          </span>
          Agregar Producto
        </button>
      </div>

      {/* FILTROS */}
      <div className="p-4 rounded-4 shadow-sm mb-4" style={{ backgroundColor: "#fffdf8", border: `1px solid ${DORADO_CLARO}` }}>
        <div className="d-flex align-items-center gap-2 mb-3">
          <Filter size={18} color={DORADO_OSCURO} />
          <h6 className="fw-bold mb-0" style={{ color: "#1a1a1a", fontSize: "16px" }}>Filtros y Búsqueda</h6>
        </div>
        <div className="mb-3 position-relative">
          <Search size={16} style={{ position: "absolute", left: "14px", top: "50%", transform: "translateY(-50%)", color: "#999" }} />
          <input type="text" className="form-control rounded-pill"
            style={{ paddingLeft: "36px", paddingTop: "10px", paddingBottom: "10px" }}
            placeholder="Buscar por producto, código o descripción..."
            value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        </div>
        <div className="d-flex gap-3 flex-wrap align-items-end">
          <div style={{ minWidth: "150px", flex: "1 1 150px" }}>
            <label style={labelFiltro}>Categoría</label>
            <select className="form-select rounded-pill" value={filtroCategoria} onChange={(e) => setFiltroCategoria(e.target.value)}>
              <option value="todas">Todas</option>
              {categorias.map((cat) => <option key={cat.id_categoria} value={cat.id_categoria}>{cat.nombre_categoria}</option>)}
            </select>
          </div>
          <div style={{ minWidth: "150px", flex: "1 1 150px" }}>
            <label style={labelFiltro}>Proveedor</label>
            <select className="form-select rounded-pill" value={filtroProveedor} onChange={(e) => setFiltroProveedor(e.target.value)}>
              <option value="todos">Todos</option>
              {proveedores.map((pv) => <option key={pv.id_proveedor} value={pv.id_proveedor}>{pv.nombre_proveedor}</option>)}
            </select>
          </div>
          <div style={{ minWidth: "150px", flex: "1 1 150px" }}>
            <label style={labelFiltro}>Estado</label>
            <select className="form-select rounded-pill" value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)}>
              <option value="todos">Todos</option>
              <option value="alto">Stock Alto</option>
              <option value="medio">Stock Medio</option>
              <option value="bajo">Stock Bajo</option>
            </select>
          </div>
          <div style={{ minWidth: "150px", flex: "1 1 150px" }}>
            <label style={labelFiltro}>Unidad</label>
            <select className="form-select rounded-pill" value={filtroUnidad} onChange={(e) => setFiltroUnidad(e.target.value)}>
              <option value="todas">Todas</option>
              {unidadesDisponibles.map((unidad) => <option key={unidad} value={unidad}>{unidad}</option>)}
            </select>
          </div>
          <div style={{ minWidth: "150px", flex: "1 1 150px" }}>
            <label style={labelFiltro}>Usuario</label>
            <select className="form-select rounded-pill" value={filtroRol} onChange={(e) => setFiltroRol(e.target.value)}>
              <option value="todos">Todos</option>
              <option value="mecanico">Mecánico</option>
              <option value="admin">Admin</option>
              <option value="gerente">Gerente</option>
              <option value="contadora">Contadora</option>
            </select>
          </div>
          <button className="btn d-flex align-items-center gap-1 fw-semibold"
            style={{ color: DORADO_OSCURO, border: `1px solid ${DORADO_OSCURO}`, borderRadius: "20px", padding: "8px 16px", whiteSpace: "nowrap" }}
            onClick={() => { setBusqueda(""); setFiltroEstado("todos"); setFiltroCategoria("todas"); setFiltroRol("todos"); setFiltroUnidad("todas"); setFiltroProveedor("todos"); }}>
            <X size={14} /> Limpiar Filtros
          </button>
        </div>
      </div>

      {/* TABLA */}
      <div className="rounded-4 shadow-sm overflow-hidden" style={{ backgroundColor: "#fffdf8", border: `1px solid ${DORADO_CLARO}` }}>
        {cargando ? (
          <div className="text-center py-5 text-muted">Cargando productos...</div>
        ) : filtrados.length === 0 ? (
          <div className="text-center py-5 text-muted">
            <Package size={40} className="mb-2 opacity-50" />
            <p>No se encontraron productos</p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table align-middle mb-0" style={{ minWidth: "1350px", backgroundColor: "#fffdf8" }}>
              <thead>
                <tr style={{ backgroundColor: ENCABEZADO }}>
                  {["ID", "Cód. Barras", "Producto", "Descripción", "Categoría", "Proveedor", "Usuario", "Rol", "Unidad", "Stock", "Precio", "Estado", "Acciones"].map((h) => (
                    <th key={h}
                      className={h === "ID" ? "ps-3" : h === "Acciones" ? "text-center" : ""}
                      style={{ backgroundColor: ENCABEZADO, color: TEXTO_ENCABEZADO, fontSize: "13px", border: "none", padding: "12px 8px", whiteSpace: "nowrap" }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtrados.map((p) => (
                  <tr key={p.id_producto} style={{ borderBottom: "1px solid #ece4d3", backgroundColor: "#fffdf8" }}>
                    <td className="ps-3 fw-bold" style={{ fontSize: "13px", color: DORADO_OSCURO }}>#{p.id_producto}</td>
                    <td className="text-muted small">{p.codigo_barras || "—"}</td>
                    <td>
                      <div className="d-flex align-items-center gap-2">
                        {p.imagen ? (
                          <img src={p.imagen} alt="" style={{ width: "35px", height: "35px", borderRadius: "8px", objectFit: "cover", flexShrink: 0 }} />
                        ) : (
                          <div style={{ width: "35px", height: "35px", borderRadius: "8px", background: "#f0ece4", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                            <Package size={16} color={DORADO_OSCURO} />
                          </div>
                        )}
                        <span className="fw-semibold" style={{ fontSize: "13px" }}>{p.nombre_producto}</span>
                      </div>
                    </td>
                    <td className="text-muted small text-truncate" style={{ maxWidth: "130px" }}>{p.descripcion || "—"}</td>
                    <td style={{ fontSize: "13px" }}>{nombreCategoria(p.id_categoria)}</td>
                    <td style={{ fontSize: "13px" }}>
                      {p.proveedores ? (
                        <div style={{ display: "flex", flexDirection: "column", gap: 1 }}>
                          <span style={{ fontWeight: 600, color: "#1a1a1a" }}>{p.proveedores.nombre_proveedor}</span>
                          <span style={{ fontSize: 11, color: "#6b7280" }}>{p.proveedores.nit}</span>
                        </div>
                      ) : (
                        <span style={{ color: "#9ca3af", fontStyle: "italic", fontSize: 12 }}>Sin proveedor</span>
                      )}
                    </td>
                    <td style={{ fontSize: "13px" }}>{p.usuarios?.username || "—"}</td>
                    <td>{getBadgeRol(p.usuarios?.rol)}</td>
                    <td className="text-muted small">{p.unidad_medida || "—"}</td>
                    <td>{getBadgeStock(p)}</td>
                    <td className="fw-bold" style={{ fontSize: "13px" }}>{p.precio_actual ? `$${p.precio_actual}` : "—"}</td>
                    <td>{getBadgeEstado(p)}</td>
                    <td>
                      <div className="d-flex justify-content-center gap-3">
                        <Eye    size={19} style={{ cursor: "pointer", color: "#555"        }} onClick={() => setVerProducto(p)} />
                        <Pencil size={19} style={{ cursor: "pointer", color: DORADO_OSCURO }} onClick={() => abrirEdicion(p)} />
                        <Trash2 size={19} style={{ cursor: "pointer", color: "#c0392b"     }} onClick={() => eliminarProducto(p)} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MODAL VER DETALLE */}
      {verProducto && (
        <div className="position-fixed top-0 start-0 w-100 h-100 d-flex justify-content-center align-items-center"
          style={{ background: "rgba(0,0,0,0.5)", zIndex: 1050 }} onClick={() => setVerProducto(null)}>
          <div className="bg-white p-4 rounded-4 shadow" style={{ width: "380px", maxHeight: "90vh", overflowY: "auto" }}
            onClick={(e) => e.stopPropagation()}>
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h5 className="fw-bold mb-0">Detalle del Producto</h5>
              <X size={20} style={{ cursor: "pointer" }} onClick={() => setVerProducto(null)} />
            </div>
            {verProducto.imagen ? (
              <img src={verProducto.imagen} alt="" style={{ width: "100%", borderRadius: "10px", marginBottom: "12px" }} />
            ) : (
              <div style={{ width: "100%", height: "120px", borderRadius: "10px", background: "#f0ece4", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "12px" }}>
                <Package size={40} color={DORADO_OSCURO} />
              </div>
            )}
            {[
              ["ID",           `#${verProducto.id_producto}`],
              ["Cód. Barras",  verProducto.codigo_barras || "—"],
              ["Nombre",       verProducto.nombre_producto],
              ["Descripción",  verProducto.descripcion || "—"],
              ["Categoría",    nombreCategoria(verProducto.id_categoria)],
              ["Proveedor",    verProducto.proveedores?.nombre_proveedor || "Sin proveedor"],
              ["NIT",          verProducto.proveedores?.nit || "—"],
              ["Usuario",      verProducto.usuarios?.username || "—"],
              ["Rol",          verProducto.usuarios?.rol || "—"],
              ["Unidad",       verProducto.unidad_medida || "—"],
              ["Precio",       verProducto.precio_actual ? `$${verProducto.precio_actual}` : "—"],
              ["Stock actual", verProducto.stock_actual],
              ["Activo",       verProducto.activo ? "Sí" : "No"],
            ].map(([label, val]) => (
              <p key={label} className="mb-1" style={{ fontSize: 13 }}>
                <strong>{label}:</strong> {val}
              </p>
            ))}
            <p className="mb-1" style={{ fontSize: 13 }}>
              <strong>Estado:</strong> {getBadgeEstado(verProducto)}
            </p>
            <button onClick={() => setVerProducto(null)} className="btn btn-secondary w-100 mt-3">Cerrar</button>
          </div>
        </div>
      )}

      {/* MODAL EDITAR PRODUCTO */}
      {editarProducto && (
        <div className="position-fixed top-0 start-0 w-100 h-100 d-flex justify-content-center align-items-center"
          style={{ background: "rgba(0,0,0,0.5)", zIndex: 1050 }} onClick={cerrarEdicion}>
          <div className="bg-white p-4 rounded-4 shadow" style={{ width: "420px", maxHeight: "90vh", overflowY: "auto" }}
            onClick={(e) => e.stopPropagation()}>
            <div className="d-flex justify-content-between align-items-center mb-1">
              <h5 className="fw-bold mb-0">Editar Producto</h5>
              <X size={20} style={{ cursor: "pointer" }} onClick={cerrarEdicion} />
            </div>
            <div style={{ width: 40, height: 3, backgroundColor: DORADO_OSCURO, borderRadius: 4, marginBottom: 18 }} />

            {campoImagen({
              previewNueva: previewEdit,
              imagenActual: editarProducto.imagen,
              onChange: (e) => seleccionarArchivo(e, setArchivoEdit, setPreviewEdit),
            })}

            <label style={labelStyle}>Nombre</label>
            <input type="text" style={inputStyle} value={formEdit.nombre_producto || ""}
              onChange={(e) => setFormEdit({ ...formEdit, nombre_producto: e.target.value })} />

            <label style={labelStyle}>Descripción</label>
            <textarea rows={2} style={{ ...inputStyle, resize: "vertical" }} value={formEdit.descripcion || ""}
              onChange={(e) => setFormEdit({ ...formEdit, descripcion: e.target.value })} />

            <label style={labelStyle}>Categoría</label>
            <select style={selectStyle} value={formEdit.id_categoria || ""}
              onChange={(e) => setFormEdit({ ...formEdit, id_categoria: e.target.value })}>
              <option value="">Sin categoría</option>
              {categorias.map((cat) => (
                <option key={cat.id_categoria} value={cat.id_categoria}>{cat.nombre_categoria}</option>
              ))}
            </select>

            <label style={labelStyle}>Proveedor</label>
            <select style={selectStyle} value={formEdit.id_proveedor || ""}
              onChange={(e) => setFormEdit({ ...formEdit, id_proveedor: e.target.value })}>
              <option value="">Sin proveedor</option>
              {proveedores.map((pv) => (
                <option key={pv.id_proveedor} value={pv.id_proveedor}>
                  {pv.nombre_proveedor} — {pv.nit}
                </option>
              ))}
            </select>

            <label style={labelStyle}>Precio</label>
            <input type="text" style={{ ...inputStyle, background: "#f0ece4", color: "#6b7280", marginBottom: 4 }}
              value={formEdit.precio_actual ? `$${formEdit.precio_actual}` : "—"} readOnly />
            <p style={{ fontSize: 11, color: "#6b7280", marginBottom: 12 }}>
              El precio se cambia desde Historial de Precios.
            </p>

            <label style={labelStyle}>Stock actual</label>
            <input type="number" style={inputStyle} value={formEdit.stock_actual || ""}
              onChange={(e) => setFormEdit({ ...formEdit, stock_actual: e.target.value })} />

            <label style={labelStyle}>Unidad de medida</label>
            <input type="text" style={inputStyle} value={formEdit.unidad_medida || ""}
              onChange={(e) => setFormEdit({ ...formEdit, unidad_medida: e.target.value })} />

            <div className="d-flex gap-2 mt-2">
              <button onClick={cerrarEdicion} className="btn btn-secondary flex-fill" disabled={guardando}>
                Cancelar
              </button>
              <button onClick={guardarEdicion} disabled={guardando} className="btn flex-fill fw-semibold"
                style={{ background: `linear-gradient(135deg, #c9941f, ${DORADO_OSCURO})`, color: "#fff", border: "none" }}>
                {guardando ? "Guardando..." : "Guardar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CREAR PRODUCTO */}
      {mostrarCrear && (
        <div className="position-fixed top-0 start-0 w-100 h-100 d-flex justify-content-center align-items-center"
          style={{ background: "rgba(0,0,0,0.5)", zIndex: 1050 }} onClick={cerrarCrear}>
          <div className="bg-white p-4 rounded-4 shadow" style={{ width: "420px", maxHeight: "90vh", overflowY: "auto" }}
            onClick={(e) => e.stopPropagation()}>
            <div className="d-flex justify-content-between align-items-center mb-1">
              <h5 className="fw-bold mb-0">Agregar Producto</h5>
              <X size={20} style={{ cursor: "pointer" }} onClick={cerrarCrear} />
            </div>
            <div style={{ width: 40, height: 3, backgroundColor: DORADO_OSCURO, borderRadius: 4, marginBottom: 18 }} />

            {campoImagen({
              previewNueva: previewNuevo,
              imagenActual: null,
              onChange: (e) => seleccionarArchivo(e, setArchivoNuevo, setPreviewNuevo),
            })}

            <label style={labelStyle}>Nombre *</label>
            <input type="text" style={inputStyle} value={formNuevo.nombre_producto}
              onChange={(e) => setFormNuevo({ ...formNuevo, nombre_producto: e.target.value })} />

            <label style={labelStyle}>Código de barras</label>
            <input type="text" style={inputStyle} value={formNuevo.codigo_barras}
              onChange={(e) => setFormNuevo({ ...formNuevo, codigo_barras: e.target.value })} />

            <label style={labelStyle}>Descripción</label>
            <textarea rows={2} style={{ ...inputStyle, resize: "vertical" }} value={formNuevo.descripcion}
              onChange={(e) => setFormNuevo({ ...formNuevo, descripcion: e.target.value })} />

            <label style={labelStyle}>Categoría</label>
            <select style={selectStyle} value={formNuevo.id_categoria}
              onChange={(e) => setFormNuevo({ ...formNuevo, id_categoria: e.target.value })}>
              <option value="">Sin categoría</option>
              {categorias.map((cat) => (
                <option key={cat.id_categoria} value={cat.id_categoria}>{cat.nombre_categoria}</option>
              ))}
            </select>

            <label style={labelStyle}>Proveedor</label>
            <select style={selectStyle} value={formNuevo.id_proveedor}
              onChange={(e) => setFormNuevo({ ...formNuevo, id_proveedor: e.target.value })}>
              <option value="">Sin proveedor</option>
              {proveedores.map((pv) => (
                <option key={pv.id_proveedor} value={pv.id_proveedor}>
                  {pv.nombre_proveedor} — {pv.nit}
                </option>
              ))}
            </select>

            <label style={labelStyle}>Precio</label>
            <input type="number" style={inputStyle} value={formNuevo.precio_actual}
              onChange={(e) => setFormNuevo({ ...formNuevo, precio_actual: e.target.value })} />

            <label style={labelStyle}>Stock inicial</label>
            <input type="number" style={inputStyle} value={formNuevo.stock_actual}
              onChange={(e) => setFormNuevo({ ...formNuevo, stock_actual: e.target.value })} />

            <label style={labelStyle}>Unidad de medida</label>
            <input type="text" style={inputStyle} value={formNuevo.unidad_medida}
              onChange={(e) => setFormNuevo({ ...formNuevo, unidad_medida: e.target.value })} />

            <div className="d-flex gap-2 mt-2">
              <button onClick={cerrarCrear} className="btn btn-secondary flex-fill" disabled={creando}>
                Cancelar
              </button>
              <button onClick={crearProducto} disabled={creando} className="btn flex-fill fw-semibold"
                style={{ background: `linear-gradient(135deg, #c9941f, ${DORADO_OSCURO})`, color: "#fff", border: "none" }}>
                {creando ? "Guardando..." : "Crear"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Inventario;