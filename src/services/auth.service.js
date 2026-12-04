const { entorno } = require('../config/entorno');
const { ROLES, ESTADOS_USUARIO, TIPOS_TOKEN } = require('../utils/constantes');
const { errorConflicto, errorNoAutenticado, errorProhibido } = require('../utils/errorApi');
const { hashearContrasena, compararContrasena, HASH_FICTICIO } = require('../utils/contrasenas');
const { generarTokenAleatorio, hashearToken, firmarTokenAcceso } = require('../utils/tokens');
const usuarioRepository = require('../repositories/usuario.repository');
const tokenRefrescoRepository = require('../repositories/tokenRefresco.repository');
const tokenUnicoUsoService = require('./tokenUnicoUso.service');
const correoService = require('./correo.service');
const proveedorGoogle = require('../config/proveedorGoogle');

const CODIGO_DUPLICADO_MONGO = 11000;
const MILISEGUNDOS_POR_DIA = 24 * 60 * 60 * 1000;

const mensajeCredencialesInvalidas = 'Correo o contraseña incorrectos';
const mensajeSesionExpirada = 'La sesión expiró, inicia sesión nuevamente';

const calcularExpiracionRefresco = () =>
  new Date(Date.now() + entorno.diasExpiracionRefresco * MILISEGUNDOS_POR_DIA);

const crearSesion = async (usuario) => {
  const tokenRefresco = generarTokenAleatorio();
  const expiraEn = calcularExpiracionRefresco();

  await tokenRefrescoRepository.crear({
    usuario: usuario._id,
    tokenHash: hashearToken(tokenRefresco),
    expiraEn,
  });

  return { tokenAcceso: firmarTokenAcceso(usuario), tokenRefresco, expiraEn };
};

const enviarVerificacionCorreo = async (usuario) => {
  const token = await tokenUnicoUsoService.emitirToken({
    usuarioId: usuario._id,
    tipo: TIPOS_TOKEN.VERIFICACION_CORREO,
  });
  await correoService.enviarCorreoVerificacion({ usuario, token });
};

const enviarRecuperacionContrasena = async (usuario) => {
  const token = await tokenUnicoUsoService.emitirToken({
    usuarioId: usuario._id,
    tipo: TIPOS_TOKEN.RECUPERACION_CONTRASENA,
  });
  await correoService.enviarCorreoRecuperacion({ usuario, token });
};

const crearUsuario = async ({ nombre, email, contrasena }) => {
  const yaExiste = await usuarioRepository.buscarPorEmail(email);
  if (yaExiste) throw errorConflicto('Ya existe una cuenta con ese correo electrónico');

  try {
    return await usuarioRepository.crear({
      nombre,
      email,
      contrasenaHash: await hashearContrasena(contrasena),
      rol: ROLES.ASISTENTE,
    });
  } catch (error) {
    if (error.code === CODIGO_DUPLICADO_MONGO) {
      throw errorConflicto('Ya existe una cuenta con ese correo electrónico');
    }
    throw error;
  }
};

const registrar = async (datos) => {
  const usuario = await crearUsuario(datos);

  // Si el correo falla la cuenta ya existe: el usuario puede pedir un reenvío
  await enviarVerificacionCorreo(usuario).catch(() => {});

  return usuario;
};

const verificarCorreo = async (token) => {
  const usuarioId = await tokenUnicoUsoService.consumirToken({ token, tipo: TIPOS_TOKEN.VERIFICACION_CORREO });
  await usuarioRepository.marcarCorreoVerificado(usuarioId);
};

// No revela si el correo existe: la respuesta es la misma en todos los casos
const reenviarVerificacionCorreo = async (email) => {
  const usuario = await usuarioRepository.buscarPorEmail(email);
  if (usuario && !usuario.correoVerificado) await enviarVerificacionCorreo(usuario).catch(() => {});
};

// Un error de envío no se propaga: solo ocurriría con correos existentes y delataría la cuenta
const solicitarRecuperacionContrasena = async (email) => {
  const usuario = await usuarioRepository.buscarPorEmail(email);
  if (usuario) await enviarRecuperacionContrasena(usuario).catch(() => {});
};

const restablecerContrasena = async ({ token, contrasena }) => {
  const usuarioId = await tokenUnicoUsoService.consumirToken({ token, tipo: TIPOS_TOKEN.RECUPERACION_CONTRASENA });
  await usuarioRepository.actualizarContrasena(usuarioId, await hashearContrasena(contrasena));
  await tokenRefrescoRepository.revocarTodosDeUsuario(usuarioId);
};

const iniciarSesion = async ({ email, contrasena }) => {
  const usuario = await usuarioRepository.buscarPorEmailConContrasena(email);
  const contrasenaCorrecta = await compararContrasena(contrasena, usuario?.contrasenaHash ?? HASH_FICTICIO);

  if (!usuario?.contrasenaHash || !contrasenaCorrecta) {
    throw errorNoAutenticado(mensajeCredencialesInvalidas);
  }
  if (usuario.estado !== ESTADOS_USUARIO.ACTIVO) {
    throw errorProhibido('Tu cuenta está suspendida. Contacta al administrador');
  }

  return { usuario, ...(await crearSesion(usuario)) };
};

const crearUsuarioGoogle = ({ sub, email, name }) =>
  usuarioRepository.crear({
    nombre: name || email.split('@')[0],
    email,
    googleId: sub,
    correoVerificado: true,
    rol: ROLES.ASISTENTE,
  });

const vincularUsuarioExistenteConGoogle = async (usuario, googleId) => {
  await usuarioRepository.vincularCuentaGoogle({
    id: usuario._id,
    googleId,
    descartarContrasena: !usuario.correoVerificado,
  });
  if (!usuario.correoVerificado) await tokenRefrescoRepository.revocarTodosDeUsuario(usuario._id);
  return usuarioRepository.buscarPorId(usuario._id);
};

const buscarUsuarioDeGoogle = async ({ sub, email }) => {
  const porGoogleId = await usuarioRepository.buscarPorGoogleId(sub);
  if (porGoogleId) return porGoogleId;

  const porEmail = await usuarioRepository.buscarPorEmail(email);
  return porEmail && vincularUsuarioExistenteConGoogle(porEmail, sub);
};

const obtenerOCrearUsuarioGoogle = async (datosGoogle) => {
  const existente = await buscarUsuarioDeGoogle(datosGoogle);
  if (existente) return existente;

  try {
    return await crearUsuarioGoogle(datosGoogle);
  } catch (error) {
    if (error.code !== CODIGO_DUPLICADO_MONGO) throw error;
    // Otra petición simultánea creó la cuenta primero
    return buscarUsuarioDeGoogle(datosGoogle);
  }
};

const iniciarSesionConGoogle = async (credencial) => {
  const datosGoogle = await proveedorGoogle.verificarCredencialGoogle(credencial);
  if (!datosGoogle.email_verified) {
    throw errorNoAutenticado('El correo de tu cuenta de Google no está verificado');
  }

  const usuario = await obtenerOCrearUsuarioGoogle({ ...datosGoogle, email: datosGoogle.email.toLowerCase() });
  if (usuario.estado !== ESTADOS_USUARIO.ACTIVO) {
    throw errorProhibido('Tu cuenta está suspendida. Contacta al administrador');
  }

  return { usuario, ...(await crearSesion(usuario)) };
};

const revocarSesionesSiHuboReutilizacion = async (tokenHash) => {
  const tokenExistente = await tokenRefrescoRepository.buscarPorHash(tokenHash);
  if (tokenExistente?.revocadoEn) {
    await tokenRefrescoRepository.revocarTodosDeUsuario(tokenExistente.usuario);
  }
};

const renovarSesion = async (tokenRefresco) => {
  if (!tokenRefresco) throw errorNoAutenticado('No hay una sesión activa');

  const tokenHash = hashearToken(tokenRefresco);
  const tokenRevocado = await tokenRefrescoRepository.revocarSiVigente(tokenHash);

  if (!tokenRevocado) {
    await revocarSesionesSiHuboReutilizacion(tokenHash);
    throw errorNoAutenticado(mensajeSesionExpirada);
  }

  const usuario = await usuarioRepository.buscarPorId(tokenRevocado.usuario);
  if (!usuario || usuario.estado !== ESTADOS_USUARIO.ACTIVO) {
    throw errorNoAutenticado(mensajeSesionExpirada);
  }

  return { usuario, ...(await crearSesion(usuario)) };
};

const cerrarSesion = async (tokenRefresco) => {
  if (!tokenRefresco) return;
  await tokenRefrescoRepository.revocarSiVigente(hashearToken(tokenRefresco));
};

const obtenerUsuarioActual = async (usuarioId) => {
  const usuario = await usuarioRepository.buscarPorId(usuarioId);
  if (!usuario) throw errorNoAutenticado(mensajeSesionExpirada);
  return usuario;
};

module.exports = {
  registrar,
  verificarCorreo,
  reenviarVerificacionCorreo,
  solicitarRecuperacionContrasena,
  restablecerContrasena,
  iniciarSesion,
  iniciarSesionConGoogle,
  renovarSesion,
  cerrarSesion,
  obtenerUsuarioActual,
  crearSesion,
};
