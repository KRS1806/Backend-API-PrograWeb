const { OAuth2Client } = require('google-auth-library');
const { entorno } = require('./entorno');
const { errorNoAutenticado } = require('../utils/errorApi');

const MENSAJE_CREDENCIAL_INVALIDA = 'No se pudo validar tu cuenta de Google';

let clienteGoogle;

const obtenerClienteGoogle = () => {
  clienteGoogle ??= new OAuth2Client(entorno.googleClientId);
  return clienteGoogle;
};

// Valida firma, vigencia y que el token fue emitido para nuestra aplicación (audience)
const verificarCredencialGoogle = async (credencial) => {
  try {
    const ticket = await obtenerClienteGoogle().verifyIdToken({
      idToken: credencial,
      audience: entorno.googleClientId,
    });
    const datos = ticket.getPayload();
    if (!datos?.sub || !datos.email) throw new Error('Credencial sin datos de usuario');
    return datos;
  } catch {
    throw errorNoAutenticado(MENSAJE_CREDENCIAL_INVALIDA);
  }
};

module.exports = { verificarCredencialGoogle };
