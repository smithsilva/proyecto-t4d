const { obtenerRoles: listarRoles } = require("../services/roles.service");

// ======================================
// OBTENER ROLES
// ======================================
const obtenerRoles = async (req, res) => {
  try {
    res.json(await listarRoles());
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

module.exports = {
  obtenerRoles,
};