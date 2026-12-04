const { Router } = require('express');
const authController = require('../controllers/auth.controller');
const validar = require('../middlewares/validar');
const autenticar = require('../middlewares/autenticar');
const { limitadorAutenticacion } = require('../middlewares/limitadorPeticiones');
const {
  esquemaRegistro,
  esquemaInicioSesion,
  esquemaGoogle,
  esquemaVerificarCorreo,
  esquemaReenviarVerificacion,
  esquemaSolicitarRecuperacion,
  esquemaRestablecerContrasena,
} = require('../validators/auth.validator');

const rutasAuth = Router();

rutasAuth.post('/register', limitadorAutenticacion, validar({ body: esquemaRegistro }), authController.registrar);
rutasAuth.post('/verify-email', validar({ body: esquemaVerificarCorreo }), authController.verificarCorreo);
rutasAuth.post(
  '/resend-verification',
  limitadorAutenticacion,
  validar({ body: esquemaReenviarVerificacion }),
  authController.reenviarVerificacion
);
rutasAuth.post(
  '/forgot-password',
  limitadorAutenticacion,
  validar({ body: esquemaSolicitarRecuperacion }),
  authController.solicitarRecuperacion
);
rutasAuth.post(
  '/reset-password',
  limitadorAutenticacion,
  validar({ body: esquemaRestablecerContrasena }),
  authController.restablecerContrasena
);
rutasAuth.post('/login', limitadorAutenticacion, validar({ body: esquemaInicioSesion }), authController.iniciarSesion);
rutasAuth.post('/google', limitadorAutenticacion, validar({ body: esquemaGoogle }), authController.iniciarSesionConGoogle);
rutasAuth.post('/renew', authController.renovarSesion);
rutasAuth.post('/logout', authController.cerrarSesion);
rutasAuth.get('/me', autenticar, authController.obtenerUsuarioActual);

module.exports = rutasAuth;
