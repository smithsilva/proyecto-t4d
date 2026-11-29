const nodemailer = require("nodemailer");

// Usa EMAIL_USER y EMAIL_PASS del .env (contraseña de aplicación de Gmail)
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

module.exports = transporter;