const supabase = require("../config/supabase");
const transporter = require("../config/nodemailer");

const SELECT_USUARIO =
  "*, roles ( id_rol, nombre_rol, descripcion, nivel_acceso )";

// Nunca devolver datos sensibles
const limpiar = (u) => {
  const { password_hash, reset_code, reset_code_expires, ...resto } = u;
  return resto;
};

const CAMPOS_PERMITIDOS = ["username", "email", "id_rol", "activo", "codigo"];

const soloPermitidos = (body) => {
  const out = {};
  for (const campo of CAMPOS_PERMITIDOS) {
    if (body[campo] !== undefined) out[campo] = body[campo];
  }
  return out;
};

// Correo con las credenciales de acceso (nunca debe tumbar la operación principal)
const enviarCredenciales = async ({ email, username, password, codigo }) => {
  try {
    await transporter.sendMail({
      from: `"Technology For Defense" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: "Tus credenciales de acceso - T4D",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 480px; margin: auto;">
          <h2 style="color:#8B6914;">Technology For Defense S.A.S.</h2>
          <p>Hola <b>${username || ""}</b>, estas son tus credenciales de acceso:</p>
          <p><b>Correo:</b> ${email}</p>
          <p><b>Contraseña:</b> ${password}</p>
          <p><b>Código de verificación:</b>
            <span style="font-size:20px; letter-spacing:4px;">${codigo}</span></p>
          <p style="color:#666; font-size:13px;">Necesitarás el código cada vez que inicies sesión.</p>
        </div>
      `,
    });
    return true;
  } catch (error) {
    console.error("ERROR ENVIANDO CREDENCIALES:", error.message);
    return false;
  }
};

// ======================================
// OBTENER USUARIOS
// ======================================
const obtenerUsuarios = async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("usuarios")
      .select(SELECT_USUARIO)
      .order("id_usuario", { ascending: true });

    if (error) throw error;
    res.json(data.map(limpiar));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// ======================================
// CREAR USUARIO (Supabase Auth + tabla usuarios + correo)
// ======================================
const crearUsuario = async (req, res) => {
  try {
    const { username, email, password, id_rol, codigo } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: "Faltan campos: email o password" });
    }

    const { data: authData, error: errorAuth } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });

    if (errorAuth) {
      const yaExiste = /already|registered|exists/i.test(errorAuth.message);
      return res.status(yaExiste ? 400 : 500).json({
        error: yaExiste ? "Ya existe un usuario con ese correo" : errorAuth.message,
      });
    }

    const { data, error } = await supabase
      .from("usuarios")
      .insert([{ username, email, id_rol, codigo, activo: true, auth_id: authData.user.id }])
      .select();

    if (error) {
      // Si falla la tabla, no dejamos un usuario huérfano en Auth
      await supabase.auth.admin.deleteUser(authData.user.id);
      if (error.code === "23505") {
        return res.status(400).json({ error: "Ya existe un usuario con ese correo" });
      }
      return res.status(500).json({ error: error.message });
    }

    const correoEnviado = await enviarCredenciales({ email, username, password, codigo });

    res.status(201).json({ success: true, correoEnviado, data: data.map(limpiar) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// ======================================
// REENVIAR CORREO (código de verificación; la contraseña no se puede recuperar)
// ======================================
const reenviarCorreo = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ error: "El correo es requerido" });
    }

    const { data: usuario, error } = await supabase
      .from("usuarios")
      .select("email, username, codigo")
      .eq("email", email)
      .single();

    if (error || !usuario) {
      return res.status(404).json({ error: "Usuario no encontrado" });
    }

    const enviado = await enviarCredenciales({
      email: usuario.email,
      username: usuario.username,
      password: "La contraseña registrada anteriormente",
      codigo: usuario.codigo,
    });

    if (!enviado) {
      return res.status(500).json({ error: "No se pudo enviar el correo" });
    }

    res.json({ success: true, message: "Correo enviado" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// ======================================
// EDITAR USUARIO
// ======================================
const editarUsuario = async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("usuarios")
      .update(soloPermitidos(req.body))
      .eq("id_usuario", req.params.id)
      .select();

    if (error) throw error;
    res.json({ success: true, data: data.map(limpiar) });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// ======================================
// ELIMINAR USUARIO (también lo borra de Supabase Auth)
// ======================================
const eliminarUsuario = async (req, res) => {
  try {
    const id = req.params.id;

    const { data: usuario } = await supabase
      .from("usuarios")
      .select("auth_id")
      .eq("id_usuario", id)
      .single();

    const { error } = await supabase.from("usuarios").delete().eq("id_usuario", id);
    if (error) throw error;

    if (usuario?.auth_id) {
      const { error: errorAuth } = await supabase.auth.admin.deleteUser(usuario.auth_id);
      if (errorAuth) console.error("No se pudo borrar de Auth:", errorAuth.message);
    }

    res.json({ success: true, message: "Usuario eliminado" });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// ======================================
// PATCH (versión simple)
// ======================================
const actualizarParcialUsuario = async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("usuarios")
      .update(soloPermitidos(req.body))
      .eq("id_usuario", req.params.id)
      .select();

    if (error) throw error;
    res.json({ success: true, data: data.map(limpiar) });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// ======================================
// PATCH USUARIO (actualización parcial, devuelve el rol)
// ======================================
const patchUsuario = async (req, res) => {
  try {
    const camposActualizar = soloPermitidos(req.body);

    if (Object.keys(camposActualizar).length === 0) {
      return res.status(400).json({
        error: "No se enviaron campos válidos para actualizar",
      });
    }

    const { data, error } = await supabase
      .from("usuarios")
      .update(camposActualizar)
      .eq("id_usuario", req.params.id)
      .select(SELECT_USUARIO);

    if (error) throw error;
    if (!data || data.length === 0) {
      return res.status(404).json({ error: "Usuario no encontrado" });
    }

    res.json({ success: true, data: data.map(limpiar) });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

module.exports = {
  obtenerUsuarios,
  crearUsuario,
  reenviarCorreo,
  editarUsuario,
  patchUsuario,
  actualizarParcialUsuario,
  eliminarUsuario,
};