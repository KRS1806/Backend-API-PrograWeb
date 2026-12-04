const { entorno } = require('../config/entorno');
const authService = require('../services/auth.service');
const { responderExito } = require('../utils/respuesta');
const { presentarUsuario } = require('../utils/presentarUsuario');

const NOMBRE_COOKIE_REFRESCO = 'tokenRefresco';

// En producción el frontend y el API viven en dominios distintos, por eso SameSite=None
const opcionesCookieBase = () => ({
  httpOnly: true,
  secure: entorno.esProduccion,
  sameSite: entorno.esProduccion ? 'none' : 'lax',
  path: '/api/auth',
});

const guardarCookieRefresco = (res, { tokenRefresco, expiraEn }) =>
  res.cookie(NOMBRE_COOKIE_REFRESCO, tokenRefresco, { ...opcionesCookieBase(), expires: expiraEn });

const responderSesion = (res, sesion) => {
  guardarCookieRefresco(res, sesion);
  responderExito(res, { usuario: presentarUsuario(sesion.usuario), tokenAcceso: sesion.tokenAcceso });
};

const registrar = async (req, res) => {
  const usuario = await authService.registrar(req.datosValidados.body);
  responderExito(res, { usuario: presentarUsuario(usuario) }, 201);
};

const verificarCorreo = async (req, res) => {
  await authService.verificarCorreo(req.datosValidados.body.token);
  responderExito(res, { mensaje: 'Correo verificado correctamente' });
};

const reenviarVerificacion = async (req, res) => {
  await authService.reenviarVerificacionCorreo(req.datosValidados.body.email);
  responderExito(res, {
    mensaje: 'Si el correo está registrado y pendiente de verificación, recibirás un nuevo enlace',
  });
};

const solicitarRecuperacion = async (req, res) => {
  await authService.solicitarRecuperacionContrasena(req.datosValidados.body.email);
  responderExito(res, {
    mensaje: 'Si el correo está registrado, recibirás un enlace para restablecer tu contraseña',
  });
};

const restablecerContrasena = async (req, res) => {
  await authService.restablecerContrasena(req.datosValidados.body);
  responderExito(res, { mensaje: 'Contraseña actualizada correctamente. Inicia sesión con tu nueva contraseña' });
};

const iniciarSesion = async (req, res) => {
  responderSesion(res, await authService.iniciarSesion(req.datosValidados.body));
};

const iniciarSesionConGoogle = async (req, res) => {
  responderSesion(res, await authService.iniciarSesionConGoogle(req.datosValidados.body.credential));
};

const renovarSesion = async (req, res) => {
  responderSesion(res, await authService.renovarSesion(req.cookies[NOMBRE_COOKIE_REFRESCO]));
};

const cerrarSesion = async (req, res) => {
  await authService.cerrarSesion(req.cookies[NOMBRE_COOKIE_REFRESCO]);
  res.clearCookie(NOMBRE_COOKIE_REFRESCO, opcionesCookieBase());
  responderExito(res, { mensaje: 'Sesión cerrada correctamente' });
};

const obtenerUsuarioActual = async (req, res) => {
  const usuario = await authService.obtenerUsuarioActual(req.usuario.id);
  responderExito(res, { usuario: presentarUsuario(usuario) });
};

module.exports = {
  registrar,
  verificarCorreo,
  reenviarVerificacion,
  solicitarRecuperacion,
  restablecerContrasena,
  iniciarSesion,
  iniciarSesionConGoogle,
  renovarSesion,
  cerrarSesion,
  obtenerUsuarioActual,
};
