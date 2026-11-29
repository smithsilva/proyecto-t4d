const express = require("express");
const router = express.Router();
const verificarRol = require("../middlewares/verificarRol");

const {
  getEmpleados,
  getEmpleado,
  postEmpleado,
  putEmpleado,
  patchEmpleado,
  deleteEmpleado,
} = require("../controllers/empleados.controller");

router.get("/",       verificarRol([1, 2]), getEmpleados);   // Admin, Contadora
router.get("/:id",    verificarRol([1, 2]), getEmpleado);    // Admin, Contadora
router.post("/",      verificarRol([1]),    postEmpleado);   // Solo Admin
router.put("/:id",    verificarRol([1]),    putEmpleado);    // Solo Admin
router.patch("/:id",  verificarRol([1, 2]), patchEmpleado);  // Admin y Contadora (Contadora solo tipo_contrato y fecha_terminacion)
router.delete("/:id", verificarRol([1]),    deleteEmpleado); // Solo Admin

module.exports = router;