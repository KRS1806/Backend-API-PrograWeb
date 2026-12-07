const { entorno } = require('./entorno');
const { errorServicioNoDisponible } = require('../utils/errorApi');

const TIEMPO_MAXIMO_MS = 30 * 1000;

const solicitarReporte = async ({ organizadorId, formato }) => {
  if (!entorno.reportesUrl) throw errorServicioNoDisponible('El servicio de reportes no está configurado');

  let respuesta;
  try {
    respuesta = await fetch(entorno.reportesUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': entorno.reportesClaveApi },
      body: JSON.stringify({ organizadorId, formato }),
      signal: AbortSignal.timeout(TIEMPO_MAXIMO_MS),
    });
  } catch (error) {
    console.error('No se pudo contactar el servicio de reportes:', error.message);
    throw errorServicioNoDisponible('No se pudo contactar el servicio de reportes');
  }

  const cuerpo = await respuesta.json().catch(() => null);
  if (!respuesta.ok || !cuerpo?.exito) {
    console.error('El servicio de reportes respondió con error:', respuesta.status, cuerpo?.error?.mensaje);
    throw errorServicioNoDisponible('No se pudo generar el reporte');
  }
  return cuerpo.datos;
};

module.exports = { solicitarReporte };
