const crypto = require('crypto');
const { entorno } = require('../config/entorno');
const { errorSolicitudInvalida } = require('./errorApi');

const MENSAJE_QR_INVALIDO = 'El código QR no es válido';

// Clave propia derivada del secreto: así el contenido de un QR nunca sirve como token de sesión
const claveDeFirma = () => crypto.createHmac('sha256', entorno.jwtSecreto).update('firma-de-entradas').digest();

const calcularFirma = (codigo) => crypto.createHmac('sha256', claveDeFirma()).update(codigo).digest('base64url');

const firmarCodigoEntrada = (codigo) => `${codigo}.${calcularFirma(codigo)}`;

const extraerCodigoEntrada = (contenidoQr) => {
  const [codigo, firma, ...sobrante] = String(contenidoQr).split('.');
  if (!codigo || !firma || sobrante.length > 0) throw errorSolicitudInvalida(MENSAJE_QR_INVALIDO);

  const esperada = Buffer.from(calcularFirma(codigo));
  const recibida = Buffer.from(firma);
  const firmaValida = esperada.length === recibida.length && crypto.timingSafeEqual(esperada, recibida);
  if (!firmaValida) throw errorSolicitudInvalida(MENSAJE_QR_INVALIDO);

  return codigo;
};

module.exports = { firmarCodigoEntrada, extraerCodigoEntrada };
