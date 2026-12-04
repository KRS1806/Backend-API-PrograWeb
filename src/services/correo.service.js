const { entorno } = require('../config/entorno');
const proveedorCorreo = require('../config/proveedorCorreo');
const { crearErrorApi } = require('../utils/errorApi');
const plantillas = require('../utils/plantillasCorreo');

const VIGENCIA_VERIFICACION = '24 horas';
const VIGENCIA_RECUPERACION = '1 hora';

const construirEnlace = (ruta, token) => `${entorno.urlFrontend}${ruta}?token=${encodeURIComponent(token)}`;

const enviar = async (usuario, plantilla) => {
  try {
    await proveedorCorreo.enviarCorreo({ para: usuario.email, ...plantilla });
  } catch (error) {
    console.error('Falló el envío de correo:', error.message);
    throw crearErrorApi({
      estado: 502,
      codigo: 'ERROR_ENVIO_CORREO',
      mensaje: 'No se pudo enviar el correo. Intenta de nuevo más tarde',
    });
  }
};

const enviarCorreoVerificacion = ({ usuario, token }) =>
  enviar(
    usuario,
    plantillas.plantillaVerificacionCorreo({
      nombre: usuario.nombre,
      enlace: construirEnlace('/verify-email', token),
      vigencia: VIGENCIA_VERIFICACION,
    })
  );

const enviarCorreoRecuperacion = ({ usuario, token }) =>
  enviar(
    usuario,
    plantillas.plantillaRecuperacionContrasena({
      nombre: usuario.nombre,
      enlace: construirEnlace('/reset-password', token),
      vigencia: VIGENCIA_RECUPERACION,
    })
  );

const enviarCorreoReservaConfirmada = ({ usuario, evento, entrada }) =>
  enviar(
    usuario,
    plantillas.plantillaReservaConfirmada({ nombre: usuario.nombre, evento, codigoEntrada: entrada.codigo })
  );

const enviarCorreoReservaCancelada = ({ usuario, evento }) =>
  enviar(usuario, plantillas.plantillaReservaCancelada({ nombre: usuario.nombre, evento }));

const enviarCorreoRecordatorio = ({ usuario, evento }) =>
  enviar(usuario, plantillas.plantillaRecordatorioEvento({ nombre: usuario.nombre, evento }));

module.exports = {
  enviarCorreoVerificacion,
  enviarCorreoRecuperacion,
  enviarCorreoReservaConfirmada,
  enviarCorreoReservaCancelada,
  enviarCorreoRecordatorio,
  VIGENCIA_VERIFICACION,
  VIGENCIA_RECUPERACION,
};
