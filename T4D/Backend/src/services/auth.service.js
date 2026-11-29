const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const supabase = require("../config/supabase");
const transporter = require("../config/nodemailer");

const quitarSensibles = (usuario) => {
  const { codigo, password_hash, reset_code, reset_code_expires, ...resto } = usuario;
  return resto;
};

const login = async (email, password, codigo) => {
  console.log("========== LOGIN ==========");
  console.log("Email:", email);

  // 1. Supabase Auth valida el correo y la contraseña
  const { error: errorAuth } = await supabase.auth.signInWithPassword({ email, password });

  // Mismo mensaje para "no existe" y "clave incorrecta"
  if (errorAuth) {
    throw new Error("Correo o contraseña incorrectos");
  }

  // 2. Datos del usuario en la tabla usuarios
  const { data: usuarioBD, error: errorUsuario } = await supabase
    .from("usuarios")
    .select("*")
    .eq("email", email)
    .single();

  if (errorUsuario || !usuarioBD) {
    throw new Error("Usuario no encontrado en el sistema");
  }

  if (!usuarioBD.activo) {
    throw new Error("Cuenta deshabilitada, contacta al administrador");
  }

  if (usuarioBD.codigo !== codigo) {
    throw new Error("Código de verificación incorrecto");
  }

  const token = jwt.sign(
    {
      id_usuario: usuarioBD.id_usuario,
      email: usuarioBD.email,
      id_rol: usuarioBD.id_rol,
    },
    process.env.JWT_SECRET,
    { expiresIn: "1h" }
  );

  return { usuario: quitarSensibles(usuarioBD), token };
};

const generarToken = () => crypto.randomBytes(32).toString("hex");

// ── SOLICITAR RESTABLECIMIENTO (envía link) ──
const forgotPassword = async (email) => {
  const respuesta = {
    mensaje: "Si el correo existe, se ha enviado un enlace de recuperación",
  };

  const { data: usuarioBD } = await supabase
    .from("usuarios")
    .select("id_usuario, email, username")
    .eq("email", email)
    .single();

  if (!usuarioBD) {
    console.log("No se encontró el usuario, no se envía correo");
    return respuesta;
  }

  const token = generarToken();
  const expira = new Date(Date.now() + 15 * 60 * 1000).toISOString();

  const { error: errorToken } = await supabase
    .from("usuarios")
    .update({ reset_code: token, reset_code_expires: expira })
    .eq("id_usuario", usuarioBD.id_usuario);

  if (errorToken) {
    console.error("Error al actualizar reset_code:", errorToken.message);
    throw new Error("No se pudo generar el enlace");
  }

  const resetLink = `${process.env.FRONTEND_URL}/reset-password?token=${token}`;
  console.log("Link de recuperación generado:", resetLink);

  await transporter.sendMail({
    from: `"Technology For Defense" <${process.env.EMAIL_USER}>`,
    to: usuarioBD.email,
    subject: "Restablecer contraseña - T4D",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 480px; margin: auto;">
        <h2 style="color:#8B6914;">Technology For Defense S.A.S.</h2>
        <p>Hola <b>${usuarioBD.username}</b>,</p>
        <p>Haz clic en el siguiente enlace para restablecer tu contraseña. Válido por 15 minutos:</p>
        <div style="text-align:center; margin:24px 0;">
          <a href="${resetLink}" style="background:#1A2336; color:#B89B6A; padding:14px 28px; border-radius:8px; text-decoration:none; font-weight:bold; display:inline-block;">
            Restablecer contraseña
          </a>
        </div>
        <p style="color:#666; font-size:13px;">Si el botón no funciona, copia y pega este enlace en tu navegador:<br>${resetLink}</p>
        <p style="margin-top:16px; color:#666;">Si no solicitaste esto, ignora este correo.</p>
      </div>
    `,
  });

  console.log("Correo enviado a:", usuarioBD.email);
  return respuesta;
};

// ── RESTABLECER CONTRASEÑA (con token) ──
const resetPassword = async (token, nuevaPassword) => {
  const { data: usuarioBD, error } = await supabase
    .from("usuarios")
    .select("id_usuario, email, reset_code_expires")
    .eq("reset_code", token)
    .single();

  if (error || !usuarioBD) {
    throw new Error("Enlace inválido o expirado");
  }

  if (new Date() > new Date(usuarioBD.reset_code_expires)) {
    throw new Error("Enlace inválido o expirado");
  }

  // Buscar el usuario en Supabase Auth por correo
  const { data: lista, error: errorLista } = await supabase.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });
  if (errorLista) throw new Error("No se pudo actualizar la contraseña");

  const authUser = lista.users.find(
    (u) => u.email && u.email.toLowerCase() === usuarioBD.email.toLowerCase()
  );
  if (!authUser) throw new Error("No se pudo actualizar la contraseña");

  const { error: errorUpdate } = await supabase.auth.admin.updateUserById(authUser.id, {
    password: nuevaPassword,
  });
  if (errorUpdate) throw new Error("No se pudo actualizar la contraseña");

  // Invalida el enlace para que no se pueda reutilizar
  await supabase
    .from("usuarios")
    .update({ reset_code: null, reset_code_expires: null })
    .eq("id_usuario", usuarioBD.id_usuario);

  return { mensaje: "Contraseña actualizada correctamente" };
};

module.exports = {
  login,
  forgotPassword,
  resetPassword,
};