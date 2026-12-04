process.env.NODE_ENV = 'test';
process.env.JWT_SECRETO = 'secreto-de-pruebas-con-largo-suficiente';

jest.mock('../src/config/proveedorCorreo', () => ({ enviarCorreo: jest.fn().mockResolvedValue() }));

const request = require('supertest');
const { crearApp } = require('../src/app');
const proveedorCorreo = require('../src/config/proveedorCorreo');
const Usuario = require('../src/models/usuario.model');
const TokenUnicoUso = require('../src/models/tokenUnicoUso.model');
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
const MENSAJE_ENLACE_INVALIDO = 'El enlace no es válido o ya expiró';

const tokenDelUltimoCorreo = () => {
  const { texto } = proveedorCorreo.enviarCorreo.mock.calls.at(-1)[0];
  return texto.match(/token=([^\s]+)/)[1];
};

const verificarCorreo = (token) => request(app).post('/api/auth/verify-email').send({ token });

const usuarioPorEmail = () => Usuario.findOne({ email: datosRegistro.email });

beforeAll(iniciarBaseDatosEnMemoria, 120000);
beforeEach(() => proveedorCorreo.enviarCorreo.mockClear().mockResolvedValue());
afterEach(limpiarColecciones);
afterAll(detenerBaseDatosEnMemoria);

describe('registro y correo de verificación', () => {
  it('envía el correo de verificación al registrarse', async () => {
    await request(app).post('/api/auth/register').send(datosRegistro);

    expect(proveedorCorreo.enviarCorreo).toHaveBeenCalledTimes(1);
    expect(proveedorCorreo.enviarCorreo.mock.calls[0][0]).toMatchObject({
      para: 'ana@correo.com',
      asunto: 'Verifica tu correo electrónico',
    });
  });

  it('crea la cuenta aunque falle el envío del correo', async () => {
    proveedorCorreo.enviarCorreo.mockRejectedValue(new Error('proveedor caído'));
    jest.spyOn(console, 'error').mockImplementation(() => {});

    const respuesta = await request(app).post('/api/auth/register').send(datosRegistro);

    expect(respuesta.status).toBe(201);
    expect(await usuarioPorEmail()).not.toBeNull();
    console.error.mockRestore();
  });

  it('guarda solo el hash del token, con vigencia de 24 horas', async () => {
    await authService.registrar(datosRegistro);
    const token = tokenDelUltimoCorreo();

    const guardado = await TokenUnicoUso.findOne();

    expect(guardado.tokenHash).not.toBe(token);
    expect(guardado.tipo).toBe(TIPOS_TOKEN.VERIFICACION_CORREO);
    const horasDeVigencia = (guardado.expiraEn - Date.now()) / 3600000;
    expect(horasDeVigencia).toBeGreaterThan(23.9);
    expect(horasDeVigencia).toBeLessThanOrEqual(24);
  });
});

describe('POST /api/auth/verify-email', () => {
  it('marca el correo como verificado con un token válido', async () => {
    await authService.registrar(datosRegistro);

    const respuesta = await verificarCorreo(tokenDelUltimoCorreo());

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.datos.mensaje).toBe('Correo verificado correctamente');
    expect((await usuarioPorEmail()).correoVerificado).toBe(true);
  });

  it('no permite usar el mismo token dos veces', async () => {
    await authService.registrar(datosRegistro);
    const token = tokenDelUltimoCorreo();
    await verificarCorreo(token);

    const segundoUso = await verificarCorreo(token);

    expect(segundoUso.status).toBe(400);
    expect(segundoUso.body.error.mensaje).toBe(MENSAJE_ENLACE_INVALIDO);
  });

  it('rechaza un token de otro tipo', async () => {
    const usuario = await authService.registrar(datosRegistro);
    const tokenRecuperacion = await tokenUnicoUsoService.emitirToken({
      usuarioId: usuario._id,
      tipo: TIPOS_TOKEN.RECUPERACION_CONTRASENA,
    });

    const respuesta = await verificarCorreo(tokenRecuperacion);

    expect(respuesta.status).toBe(400);
    expect((await usuarioPorEmail()).correoVerificado).toBe(false);
  });

  it('exige el token en el cuerpo', async () => {
    const respuesta = await request(app).post('/api/auth/verify-email').send({});

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.error.detalles[0].campo).toBe('token');
  });
});

describe('POST /api/auth/resend-verification', () => {
  const reenviar = (email) => request(app).post('/api/auth/resend-verification').send({ email });

  it('envía un enlace nuevo e invalida el anterior', async () => {
    await authService.registrar(datosRegistro);
    const tokenAnterior = tokenDelUltimoCorreo();

    const respuesta = await reenviar(datosRegistro.email);
    const tokenNuevo = tokenDelUltimoCorreo();

    expect(respuesta.status).toBe(200);
    expect(tokenNuevo).not.toBe(tokenAnterior);
    expect((await verificarCorreo(tokenAnterior)).status).toBe(400);
    expect((await verificarCorreo(tokenNuevo)).status).toBe(200);
  });

  it('responde igual y no envía nada si el correo no existe o ya está verificado', async () => {
    await authService.registrar(datosRegistro);
    await Usuario.updateOne({ email: datosRegistro.email }, { correoVerificado: true });
    proveedorCorreo.enviarCorreo.mockClear();

    const yaVerificado = await reenviar(datosRegistro.email);
    const inexistente = await reenviar('nadie@correo.com');

    expect(yaVerificado.status).toBe(200);
    expect(inexistente.body).toEqual(yaVerificado.body);
    expect(proveedorCorreo.enviarCorreo).not.toHaveBeenCalled();
  });
});
