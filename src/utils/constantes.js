const ROLES = Object.freeze({
  ADMINISTRADOR: 'administrador',
  ORGANIZADOR: 'organizador',
  ASISTENTE: 'asistente',
});

const ESTADOS_USUARIO = Object.freeze({
  ACTIVO: 'activo',
  SUSPENDIDO: 'suspendido',
});

const ESTADOS_EVENTO = Object.freeze({
  BORRADOR: 'borrador',
  PUBLICADO: 'publicado',
  CANCELADO: 'cancelado',
  FINALIZADO: 'finalizado',
});

const ESTADOS_RESERVACION = Object.freeze({
  CONFIRMADA: 'confirmada',
  CANCELADA: 'cancelada',
});

const ESTADOS_ENTRADA = Object.freeze({
  VALIDA: 'valida',
  USADA: 'usada',
  ANULADA: 'anulada',
});

const TIPOS_TOKEN = Object.freeze({
  VERIFICACION_CORREO: 'verificacion_correo',
  RECUPERACION_CONTRASENA: 'recuperacion_contrasena',
});

const VIGENCIA_TOKENS_MS = Object.freeze({
  [TIPOS_TOKEN.VERIFICACION_CORREO]: 24 * 60 * 60 * 1000,
  [TIPOS_TOKEN.RECUPERACION_CONTRASENA]: 60 * 60 * 1000,
});

const EXTENSIONES_POR_TIPO_IMAGEN = Object.freeze({
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
});

const FORMATOS_REPORTE = Object.freeze(['pdf', 'csv']);

const CARPETAS_ALMACENAMIENTO = Object.freeze({
  IMAGENES_EVENTOS: 'eventos',
  REPORTES: 'reportes',
});

module.exports = {
  ROLES,
  EXTENSIONES_POR_TIPO_IMAGEN,
  CARPETAS_ALMACENAMIENTO,
  FORMATOS_REPORTE,
  ESTADOS_USUARIO,
  ESTADOS_EVENTO,
  ESTADOS_RESERVACION,
  ESTADOS_ENTRADA,
  TIPOS_TOKEN,
  VIGENCIA_TOKENS_MS,
};
