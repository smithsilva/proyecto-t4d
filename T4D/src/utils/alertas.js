import Swal from "sweetalert2";

const DORADO = "#d4a743";
const DORADO_OSCURO = "#8c6b3f";
const NAVY = "#0e1621";

// Estilos globales: afectan también a los Swal.fire que ya tienes en otros archivos
if (typeof document !== "undefined" && !document.getElementById("t4d-alertas-css")) {
  const st = document.createElement("style");
  st.id = "t4d-alertas-css";
  st.textContent = `
    .swal2-popup:not(.swal2-toast){border-radius:18px;border-top:4px solid ${DORADO};padding:1.6rem 1.4rem 1.4rem;box-shadow:0 24px 60px rgba(14,22,33,.30);font-family:inherit}
    .swal2-popup:not(.swal2-toast) .swal2-title{color:${NAVY};font-size:21px;font-weight:700}
    .swal2-popup:not(.swal2-toast) .swal2-html-container{color:#4b5563;font-size:14px;line-height:1.55}
    .swal2-actions .swal2-confirm{background:linear-gradient(135deg,${DORADO},${DORADO_OSCURO}) !important;color:#fff !important;border-radius:10px;font-weight:600;padding:10px 24px;box-shadow:0 6px 16px rgba(212,167,67,.35)}
    .swal2-actions .swal2-confirm.t4d-danger{background:linear-gradient(135deg,#ef4444,#b91c1c) !important;box-shadow:0 6px 16px rgba(220,38,38,.30)}
    .swal2-actions .swal2-cancel{background:#f1f5f9 !important;color:#334155 !important;border-radius:10px;font-weight:600;padding:10px 24px}
    .swal2-popup.swal2-toast{background:${NAVY};color:#fff;border-left:4px solid ${DORADO};border-radius:12px;box-shadow:0 12px 30px rgba(0,0,0,.35);padding:12px 16px}
    .swal2-toast .swal2-title{color:#fff;font-size:14px;font-weight:600;margin:0 0 0 .6em}
    .swal2-toast .swal2-html-container{color:#cbd5e1;font-size:12.5px;margin:2px 0 0 .6em}
    .swal2-toast .swal2-timer-progress-bar{background:${DORADO}}
    .swal2-toast.t4d-success{border-left-color:#22c55e}
    .swal2-toast.t4d-error{border-left-color:#ef4444}
    .swal2-toast.t4d-warning{border-left-color:#f59e0b}
    .swal2-toast.t4d-info{border-left-color:#38bdf8}
  `;
  document.head.appendChild(st);
}

const esc = (s = "") =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br>");

// Aviso pequeño arriba a la derecha (se cierra solo)
const toast = (icon, title, texto) =>
  Swal.fire({
    toast: true,
    position: "top-end",
    icon,
    title,
    html: texto ? esc(texto) : undefined,
    showConfirmButton: false,
    timer: 3800,
    timerProgressBar: true,
    customClass: { popup: `t4d-${icon}` },
    didOpen: (t) => {
      t.addEventListener("mouseenter", Swal.stopTimer);
      t.addEventListener("mouseleave", Swal.resumeTimer);
    },
  });

export const notificar = {
  exito: (titulo, texto) => toast("success", titulo, texto),
  error: (titulo, texto) => toast("error", titulo, texto),
  aviso: (titulo, texto) => toast("warning", titulo, texto),
  info:  (titulo, texto) => toast("info", titulo, texto),
};

// Ventana centrada con botón (para errores importantes)
export const alerta = ({ icon = "info", title, text }) =>
  Swal.fire({
    icon,
    title,
    html: text ? esc(text) : undefined,
    confirmButtonText: "Entendido",
  });

// Reemplazo de window.confirm -> devuelve true / false
export const confirmar = async ({
  title = "¿Estás seguro?",
  text,
  confirmText = "Sí, continuar",
  cancelText = "Cancelar",
  peligro = false,
} = {}) => {
  const r = await Swal.fire({
    icon: peligro ? "warning" : "question",
    title,
    html: text ? esc(text) : undefined,
    showCancelButton: true,
    reverseButtons: true,
    focusCancel: peligro,
    confirmButtonText: confirmText,
    cancelButtonText: cancelText,
    customClass: { confirmButton: peligro ? "t4d-danger" : "" },
  });
  return r.isConfirmed;
};