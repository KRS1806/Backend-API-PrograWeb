process.env.NODE_ENV = 'test';
process.env.JWT_SECRETO = 'secreto-de-pruebas-con-largo-suficiente';

jest.mock('../src/config/proveedorCorreo', () => ({ enviarCorreo: jest.fn().mockResolvedValue() }));
jest.mock('../src/config/proveedorGoogle', () => ({ verificarCredencialGoogle: jest.fn() }));
jest.mock('../src/middlewares/limitadorPeticiones', () => {
  const pasar = (req, res, next) => next();
  return { limitadorPeticiones: pasar, limitadorAutenticacion: pasar, crearLimitador: jest.fn() };
});

const request = require('supertest');
const { crearApp } = require('../src/app');
const proveedorGoogle = require('../src/config/proveedorGoogle');
const Usuario = require('../src/models/usuario.model');
const TokenRefresco = require('../src/models/tokenRefresco.model');
const authService = require('../src/services/auth.service');
const { errorNoAutenticado } = require('../src/utils/errorApi');
const {
  iniciarBaseDatosEnMemoria,
  limpiarColecciones,
  detenerBaseDatosEnMemoria,
} = require('./ayudantes/baseDatosEnMemoria');

const app = crearApp();

const datosGoogle = (sobrescribir = {}) => ({
  sub: 'google-123',
  email: 'ana@correo.com',
  email_verified: true,
  name: 'Ana Pérez',
  ...sobrescribir,
});

const datosRegistro = { nombre: 'Ana Pérez', email: 'ana@correo.com', contrasena: 'Clave1234' };

const loginConGoogle = (credential = 'credencial-valida') => request(app).post('/api/auth/google').send({ credential });

const loginConContrasena = () =>
  request(app).post('/api/auth/login').send({ email: datosRegistro.email, contrasena: datosRegistro.contrasena });

beforeAll(iniciarBaseDatosEnMemoria, 120000);
beforeEach(() => proveedorGoogle.verificarCredencialGoogle.mockReset().mockResolvedValue(datosGoogle()));
afterEach(limpiarColecciones);
afterAll(detenerBaseDatosEnMemoria);

describe('POST /api/auth/google', () => {
  it('registra a un usuario nuevo con correo verificado, sin contraseña, y abre su sesión', async () => {
    const respuesta = await loginConGoogle();

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.datos.tokenAcceso).toBeDefined();
    expect(respuesta.headers['set-cookie'].some((c) => c.startsWith('tokenRefresco=') && /HttpOnly/i.test(c))).toBe(true);
    expect(respuesta.body.datos.usuario).toMatchObject({
      nombre: 'Ana Pérez',
      email: 'ana@correo.com',
      rol: 'asistente',
      correoVerificado: true,
    });
    const usuario = await Usuario.findOne({ email: 'ana@correo.com' }).select('+contrasenaHash');
    expect(usuario.googleId).toBe('google-123');
    expect(usuario.contrasenaHash).toBeUndefined();
  });

  it('en un segundo ingreso reconoce al mismo usuario sin duplicarlo', async () => {
    const primero = await loginConGoogle();
    const segundo = await loginConGoogle();

    expect(segundo.body.datos.usuario.id).toBe(primero.body.datos.usuario.id);
    expect(await Usuario.countDocuments()).toBe(1);
  });

  it('vincula una cuenta existente por correo sin importar mayúsculas y conserva su contraseña si ya estaba verificada', async () => {
    const existente = await authService.registrar(datosRegistro);
    await Usuario.updateOne({ _id: existente._id }, { correoVerificado: true });
    proveedorGoogle.verificarCredencialGoogle.mockResolvedValue(datosGoogle({ email: 'ANA@Correo.com' }));

    const respuesta = await loginConGoogle();

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.datos.usuario.id).toBe(String(existente._id));
    expect(await Usuario.countDocuments()).toBe(1);
    expect((await Usuario.findById(existente._id)).googleId).toBe('google-123');
    expect((await loginConContrasena()).status).toBe(200);
  });

  it('al vincular una cuenta sin verificar descarta su contraseña y cierra sus sesiones', async () => {
    const existente = await authService.registrar(datosRegistro);
    await loginConContrasena();

    const respuesta = await loginConGoogle();

    expect(respuesta.status).toBe(200);
    const usuario = await Usuario.findById(existente._id).select('+contrasenaHash');
    expect(usuario.correoVerificado).toBe(true);
    expect(usuario.contrasenaHash).toBeUndefined();
    expect((await loginConContrasena()).status).toBe(401);
    const sesionesPrevias = await TokenRefresco.countDocuments({ usuario: existente._id, revocadoEn: { $ne: null } });
    expect(sesionesPrevias).toBe(1);
  });

  it('rechaza una cuenta de Google con el correo sin verificar y no crea usuario', async () => {
    proveedorGoogle.verificarCredencialGoogle.mockResolvedValue(datosGoogle({ email_verified: false }));

    const respuesta = await loginConGoogle();

    expect(respuesta.status).toBe(401);
    expect(respuesta.body.error.mensaje).toBe('El correo de tu cuenta de Google no está verificado');
    expect(await Usuario.countDocuments()).toBe(0);
  });

  it('responde 401 cuando la credencial no es válida', async () => {
    proveedorGoogle.verificarCredencialGoogle.mockRejectedValue(errorNoAutenticado('No se pudo validar tu cuenta de Google'));

    const respuesta = await loginConGoogle('falsa');

    expect(respuesta.status).toBe(401);
    expect(respuesta.body.error.codigo).toBe('NO_AUTENTICADO');
    expect(await Usuario.countDocuments()).toBe(0);
  });

  it('impide el acceso a un usuario suspendido', async () => {
    await loginConGoogle();
    await Usuario.updateOne({ googleId: 'google-123' }, { estado: 'suspendido' });

    const respuesta = await loginConGoogle();

    expect(respuesta.status).toBe(403);
    expect(respuesta.body.error.codigo).toBe('PROHIBIDO');
  });

  it('exige la credencial en el cuerpo', async () => {
    const respuesta = await request(app).post('/api/auth/google').send({});

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.error.detalles[0].campo).toBe('credential');
  });

  it('dos primeros ingresos simultáneos crean una sola cuenta', async () => {
    const respuestas = await Promise.all([loginConGoogle(), loginConGoogle()]);

    expect(respuestas.map((r) => r.status)).toEqual([200, 200]);
    expect(await Usuario.countDocuments()).toBe(1);
  });

  it('el usuario de Google puede renovar su sesión con la cookie de refresco', async () => {
    const respuesta = await loginConGoogle();
    const cookie = respuesta.headers['set-cookie'][0].split(';')[0];

    const renovada = await request(app).post('/api/auth/renew').set('Cookie', cookie);

    expect(renovada.status).toBe(200);
  });
});
