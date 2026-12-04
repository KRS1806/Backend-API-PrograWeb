process.env.NODE_ENV = 'test';
process.env.JWT_SECRETO = 'secreto-de-pruebas-con-largo-suficiente';

jest.mock('../src/config/proveedorCorreo', () => ({ enviarCorreo: jest.fn().mockResolvedValue() }));
jest.mock('../src/middlewares/limitadorPeticiones', () => {
  const pasar = (req, res, next) => next();
  return { limitadorPeticiones: pasar, limitadorAutenticacion: pasar, crearLimitador: jest.fn() };
});

const request = require('supertest');
const { crearApp } = require('../src/app');
const proveedorCorreo = require('../src/config/proveedorCorreo');
const Usuario = require('../src/models/usuario.model');
const TokenUnicoUso = require('../src/models/tokenUnicoUso.model');
const TokenRefresco = require('../src/models/tokenRefresco.model');
const authService = require('../src/services/auth.service');
const tokenUnicoUsoService = require('../src/services/tokenUnicoUso.service');
const { TIPOS_TOKEN } = require('../src/utils/constantes');
const {
  iniciarBaseDatosEnMemoria,
  limpiarColecciones,
  detenerBaseDatosEnMemoria,
} = require('./ayudantes/baseDatosEnMemoria');

const app = crearApp();

const datosRegistro = { nombre: 'Ana Pérez', email: 'ana@correo.com', contrasena: 'Clave1234' };
const CONTRASENA_NUEVA = 'NuevaClave99';
const MENSAJE_ENLACE_INVALIDO = 'El enlace no es válido o ya expiró';

const ultimoCorreo = () => proveedorCorreo.enviarCorreo.mock.calls.at(-1)[0];
const tokenDelUltimoCorreo = () => ultimoCorreo().texto.match(/token=([^\s]+)/)[1];

const solicitarRecuperacion = (email = datosRegistro.email) =>
  request(app).post('/api/auth/forgot-password').send({ email });

const restablecer = (token, contrasena = CONTRASENA_NUEVA) =>
  request(app).post('/api/auth/reset-password').send({ token, contrasena });

const iniciarSesion = (contrasena) =>
  request(app).post('/api/auth/login').send({ email: datosRegistro.email, contrasena });

const crearUsuarioConTokenDeRecuperacion = async () => {
  await authService.registrar(datosRegistro);
  await authService.solicitarRecuperacionContrasena(datosRegistro.email);
  return tokenDelUltimoCorreo();
};

beforeAll(iniciarBaseDatosEnMemoria, 120000);
beforeEach(() => proveedorCorreo.enviarCorreo.mockClear().mockResolvedValue());
afterEach(limpiarColecciones);
afterAll(detenerBaseDatosEnMemoria);

describe('POST /api/auth/forgot-password', () => {
  it('envía por correo un enlace de restablecimiento al usuario', async () => {
    await authService.registrar(datosRegistro);
    proveedorCorreo.enviarCorreo.mockClear();

    const respuesta = await solicitarRecuperacion();

    expect(respuesta.status).toBe(200);
    expect(proveedorCorreo.enviarCorreo).toHaveBeenCalledTimes(1);
    expect(ultimoCorreo()).toMatchObject({ para: 'ana@correo.com', asunto: 'Restablece tu contraseña' });
    expect(ultimoCorreo().texto).toContain('/reset-password?token=');
  });

  it('guarda solo el hash del token, con vigencia de 1 hora', async () => {
    const token = await crearUsuarioConTokenDeRecuperacion();

    const guardado = await TokenUnicoUso.findOne({ tipo: TIPOS_TOKEN.RECUPERACION_CONTRASENA });

    expect(guardado.tokenHash).not.toBe(token);
    const minutosDeVigencia = (guardado.expiraEn - Date.now()) / 60000;
    expect(minutosDeVigencia).toBeGreaterThan(59);
    expect(minutosDeVigencia).toBeLessThanOrEqual(60);
  });

  it('responde igual y no envía nada si el correo no existe', async () => {
    await authService.registrar(datosRegistro);
    proveedorCorreo.enviarCorreo.mockClear();

    const existente = await solicitarRecuperacion();
    proveedorCorreo.enviarCorreo.mockClear();
    const inexistente = await solicitarRecuperacion('nadie@correo.com');

    expect(inexistente.status).toBe(200);
    expect(inexistente.body).toEqual(existente.body);
    expect(proveedorCorreo.enviarCorreo).not.toHaveBeenCalled();
  });

  it('responde igual aunque falle el envío del correo', async () => {
    await authService.registrar(datosRegistro);
    proveedorCorreo.enviarCorreo.mockRejectedValue(new Error('proveedor caído'));
    jest.spyOn(console, 'error').mockImplementation(() => {});

    const respuesta = await solicitarRecuperacion();

    expect(respuesta.status).toBe(200);
    console.error.mockRestore();
  });

  it('un nuevo pedido invalida el enlace anterior', async () => {
    const tokenAnterior = await crearUsuarioConTokenDeRecuperacion();
    await solicitarRecuperacion();
    const tokenNuevo = tokenDelUltimoCorreo();

    expect((await restablecer(tokenAnterior)).status).toBe(400);
    expect((await restablecer(tokenNuevo)).status).toBe(200);
  });
});

describe('POST /api/auth/reset-password', () => {
  it('cambia la contraseña: sirve la nueva y deja de servir la anterior', async () => {
    const token = await crearUsuarioConTokenDeRecuperacion();

    const respuesta = await restablecer(token);

    expect(respuesta.status).toBe(200);
    expect((await iniciarSesion(CONTRASENA_NUEVA)).status).toBe(200);
    expect((await iniciarSesion(datosRegistro.contrasena)).status).toBe(401);
  });

  it('guarda la contraseña nueva cifrada', async () => {
    const token = await crearUsuarioConTokenDeRecuperacion();
    await restablecer(token);

    const usuario = await Usuario.findOne({ email: datosRegistro.email }).select('+contrasenaHash');

    expect(usuario.contrasenaHash).not.toBe(CONTRASENA_NUEVA);
    expect(usuario.contrasenaHash).toMatch(/^\$2[aby]\$/);
  });

  it('invalida el token después de usarlo', async () => {
    const token = await crearUsuarioConTokenDeRecuperacion();
    await restablecer(token);

    const segundoUso = await restablecer(token, 'OtraClave123');

    expect(segundoUso.status).toBe(400);
    expect(segundoUso.body.error.mensaje).toBe(MENSAJE_ENLACE_INVALIDO);
    expect((await iniciarSesion(CONTRASENA_NUEVA)).status).toBe(200);
  });

  it('con dos peticiones simultáneas solo una consume el token', async () => {
    const token = await crearUsuarioConTokenDeRecuperacion();

    const respuestas = await Promise.all([restablecer(token), restablecer(token)]);

    expect(respuestas.map((r) => r.status).sort()).toEqual([200, 400]);
  });

  it('rechaza un token expirado y conserva la contraseña actual', async () => {
    const token = await crearUsuarioConTokenDeRecuperacion();
    await TokenUnicoUso.updateMany({}, { expiraEn: new Date(Date.now() - 1000) });

    const respuesta = await restablecer(token);

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.error.mensaje).toBe(MENSAJE_ENLACE_INVALIDO);
    expect((await iniciarSesion(datosRegistro.contrasena)).status).toBe(200);
  });

  it('una contraseña débil se rechaza sin gastar el token', async () => {
    const token = await crearUsuarioConTokenDeRecuperacion();

    const debil = await restablecer(token, 'corta');
    const valida = await restablecer(token);

    expect(debil.status).toBe(400);
    expect(debil.body.error.detalles[0].campo).toBe('contrasena');
    expect(valida.status).toBe(200);
  });

  it('rechaza un token inventado y uno de otro tipo', async () => {
    const usuario = await authService.registrar(datosRegistro);
    const tokenVerificacion = await tokenUnicoUsoService.emitirToken({
      usuarioId: usuario._id,
      tipo: TIPOS_TOKEN.VERIFICACION_CORREO,
    });

    expect((await restablecer('token-inventado')).status).toBe(400);
    expect((await restablecer(tokenVerificacion)).status).toBe(400);
    expect((await iniciarSesion(datosRegistro.contrasena)).status).toBe(200);
  });

  it('cierra todas las sesiones abiertas del usuario', async () => {
    const token = await crearUsuarioConTokenDeRecuperacion();
    const sesion = await iniciarSesion(datosRegistro.contrasena);
    const cookie = sesion.headers['set-cookie'][0].split(';')[0];

    await restablecer(token);

    expect(await TokenRefresco.countDocuments({ revocadoEn: null })).toBe(0);
    expect((await request(app).post('/api/auth/renew').set('Cookie', cookie)).status).toBe(401);
  });
});
