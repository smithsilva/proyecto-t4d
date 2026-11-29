const supabase = require('../config/supabase');
const { resolver } = require('../utils/db');

// Supabase devuelve máximo 1000 filas por consulta; se piden en bloques para traerlas todas.
const traerTodo = async (tabla, columnas, ordenar) => {
  const filas = [];
  const TAM = 1000;
  for (let desde = 0; ; desde += TAM) {
    let q = supabase.from(tabla).select(columnas);
    if (ordenar) q = q.order(ordenar.columna, { ascending: ordenar.asc });
    const lote = resolver(await q.range(desde, desde + TAM - 1));
    filas.push(...lote);
    if (lote.length < TAM) break;
  }
  return filas;
};

// Arma { id: fila } de una tabla de catálogo
const mapaDe = async (tabla, columnaId, columnas) => {
  const filas = resolver(await supabase.from(tabla).select(columnas));
  return Object.fromEntries(filas.map((f) => [f[columnaId], f]));
};

// ─── MANTENIMIENTO ────────────────────────────────────────────────────────

exports.getResumenVentas = async () => {
  const data = await traerTodo('mantenimiento', 'total');

  const totales = data.map(v => parseFloat(v.total) || 0);
  const suma = totales.reduce((a, b) => a + b, 0);
  return {
    total_servicios: totales.length,
    ingresos_totales: suma,
    ticket_promedio: totales.length ? suma / totales.length : 0,
    servicio_maximo: totales.length ? Math.max(...totales) : 0,
    servicio_minimo: totales.length ? Math.min(...totales) : 0,
  };
};

exports.getVentasPorSucursal = async () => {
  const [mant, sucursales] = await Promise.all([
    traerTodo('mantenimiento', 'total, id_sucursal'),
    mapaDe('sucursales', 'id_sucursal', 'id_sucursal, nombre_sucursal'),
  ]);
  const data = mant.map(m => ({
    total: m.total,
    nombre_sucursal: sucursales[m.id_sucursal]?.nombre_sucursal,
  }));

  const mapa = {};
  data.forEach(v => {
    const nombre = v.nombre_sucursal || 'Sin sucursal';
    if (!mapa[nombre]) mapa[nombre] = { sucursal: nombre, total_servicios: 0, ingresos: 0 };
    mapa[nombre].total_servicios += 1;
    mapa[nombre].ingresos += parseFloat(v.total) || 0;
  });
  return Object.values(mapa).sort((a, b) => b.ingresos - a.ingresos);
};

exports.getVentasPorMetodoPago = async () => {
  const [mant, metodos] = await Promise.all([
    traerTodo('mantenimiento', 'total, id_metodo_pago'),
    mapaDe('metodos_pago', 'id_metodo_pago', 'id_metodo_pago, nombre_metodo'),
  ]);
  const data = mant.map(m => ({
    total: m.total,
    nombre_metodo: metodos[m.id_metodo_pago]?.nombre_metodo,
  }));

  const mapa = {};
  data.forEach(v => {
    const metodo = v.nombre_metodo || 'Sin método';
    if (!mapa[metodo]) mapa[metodo] = { metodo_pago: metodo, cantidad: 0, total: 0 };
    mapa[metodo].cantidad += 1;
    mapa[metodo].total += parseFloat(v.total) || 0;
  });
  return Object.values(mapa).sort((a, b) => b.total - a.total);
};

// ─── INVENTARIO ────────────────────────────────────────────────────────────

exports.getStockBajo = async () =>
  resolver(
    await supabase
      .from('productos')
      .select('id_producto, nombre_producto, stock_actual')
      .eq('activo', true)
      .lte('stock_actual', 5)
      .order('stock_actual', { ascending: true })
  );

exports.getMovimientosInventario = async () => {
  const filas = resolver(
    await supabase
      .from('movimientos_inventario')
      .select('id_movimiento, tipo_movimiento, cantidad, fecha_movimiento, observacion, productos ( nombre_producto ), usuarios ( username )')
      .order('fecha_movimiento', { ascending: false })
      .limit(100)
  );
  const data = filas.map(m => ({
    ...m,
    nombre_producto: m.productos?.nombre_producto,
    username: m.usuarios?.username,
  }));

  return data.map(m => ({
    id: m.id_movimiento,
    producto: m.nombre_producto || '—',
    tipo: m.tipo_movimiento,
    cantidad: m.cantidad,
    fecha: m.fecha_movimiento,
    usuario: m.username || '—',
    observacion: m.observacion || '—',
  }));
};

exports.getValorizacionInventario = async () => {
  const data = await traerTodo('productos', 'id_producto, nombre_producto, stock_actual, precio_actual, activo');
  const activos = data.filter(p => p.activo === true);

  return activos
    .map(p => ({
      id: p.id_producto,
      nombre: p.nombre_producto,
      stock_actual: p.stock_actual,
      precio_actual: p.precio_actual,
      valorizacion: (p.stock_actual || 0) * (p.precio_actual || 0),
    }))
    .sort((a, b) => b.valorizacion - a.valorizacion);
};

// ─── CLIENTES ──────────────────────────────────────────────────────────────

exports.getTopClientes = async () => {
  const [mant, clientes] = await Promise.all([
    traerTodo('mantenimiento', 'total, id_cliente'),
    mapaDe('clientes', 'id_cliente', 'id_cliente, nombre_completo'),
  ]);
  const data = mant.map(m => ({
    total: m.total,
    id_cliente: m.id_cliente,
    nombre_completo: clientes[m.id_cliente]?.nombre_completo,
  }));

  const mapa = {};
  data.forEach(v => {
    const id = v.id_cliente;
    const nombre = v.nombre_completo || 'Sin cliente';
    if (!id) return;
    if (!mapa[id]) mapa[id] = { id, nombre, total_servicios: 0, total_gastado: 0 };
    mapa[id].total_servicios += 1;
    mapa[id].total_gastado += parseFloat(v.total) || 0;
  });
  return Object.values(mapa)
    .sort((a, b) => b.total_gastado - a.total_gastado)
    .slice(0, 10);
};

// ─── EMPLEADOS ─────────────────────────────────────────────────────────────

exports.getRendimientoEmpleados = async () => {
  const [mant, empleados] = await Promise.all([
    traerTodo('mantenimiento', 'total, id_empleado_cajero'),
    mapaDe('empleados', 'cedula', 'cedula, nombre_completo'),
  ]);
  const data = mant.map(m => ({
    total: m.total,
    cedula: empleados[m.id_empleado_cajero] ? m.id_empleado_cajero : null,
    nombre_completo: empleados[m.id_empleado_cajero]?.nombre_completo,
  }));

  const mapa = {};
  data.forEach(v => {
    const cedula = v.cedula;
    const nombre = v.nombre_completo || 'Sin empleado';
    if (!cedula) return;
    if (!mapa[cedula]) mapa[cedula] = { cedula, nombre, servicios_realizados: 0, total_generado: 0 };
    mapa[cedula].servicios_realizados += 1;
    mapa[cedula].total_generado += parseFloat(v.total) || 0;
  });
  return Object.values(mapa)
    .map(e => ({
      ...e,
      promedio_servicio: e.servicios_realizados ? e.total_generado / e.servicios_realizados : 0,
    }))
    .sort((a, b) => b.total_generado - a.total_generado);
};

// ─── FINANCIERO ────────────────────────────────────────────────────────────

exports.getBalancePeriodo = async () => {
  const data = await traerTodo('movimientos_contables', 'valor, tipo_movimiento, fecha_movimiento', { columna: 'fecha_movimiento', asc: false });

  const mapa = {};
  data.forEach(v => {
    if (!v.fecha_movimiento) return;
    const fechaTxt = v.fecha_movimiento instanceof Date
      ? v.fecha_movimiento.toISOString()
      : String(v.fecha_movimiento);
    const periodo = fechaTxt.slice(0, 7);
    if (!mapa[periodo]) mapa[periodo] = { periodo, ingresos: 0, egresos: 0, cantidad_movimientos: 0 };
    mapa[periodo].cantidad_movimientos += 1;
    // Tu tabla usa 'Ingreso' y 'Egreso' con mayúscula
    if (v.tipo_movimiento === 'Ingreso') {
      mapa[periodo].ingresos += parseFloat(v.valor) || 0;
    } else if (v.tipo_movimiento === 'Egreso') {
      mapa[periodo].egresos += parseFloat(v.valor) || 0;
    }
  });
  return Object.values(mapa)
    .sort((a, b) => b.periodo.localeCompare(a.periodo))
    .slice(0, 12);
};

// ─── PRODUCTOS MÁS USADOS ─────────────────────────────────────────────────

exports.getMasVendidos = async () => {
  const [detalle, productos] = await Promise.all([
    traerTodo('detalle_asignacion', 'cantidad, id_producto'),
    mapaDe('productos', 'id_producto', 'id_producto, nombre_producto, precio_actual'),
  ]);
  const data = detalle.map(d => ({
    cantidad: d.cantidad,
    id_producto: productos[d.id_producto] ? d.id_producto : null,
    nombre_producto: productos[d.id_producto]?.nombre_producto,
    precio_actual: productos[d.id_producto]?.precio_actual,
  }));

  const mapa = {};
  data.forEach(d => {
    const id = d.id_producto;
    const nombre = d.nombre_producto || 'Sin nombre';
    if (!id) return;
    if (!mapa[id]) mapa[id] = { id, nombre, unidades_usadas: 0, ingresos_generados: 0 };
    mapa[id].unidades_usadas += d.cantidad || 0;
    mapa[id].ingresos_generados += (d.cantidad || 0) * (parseFloat(d.precio_actual) || 0);
  });
  return Object.values(mapa)
    .sort((a, b) => b.unidades_usadas - a.unidades_usadas)
    .slice(0, 10);
};