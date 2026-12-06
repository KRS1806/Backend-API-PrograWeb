process.env.NODE_ENV = 'test';
process.env.JWT_SECRETO = 'secreto-de-pruebas-con-largo-suficiente';

jest.mock('../src/config/proveedorAlmacenamiento', () => ({
  firmarSubida: jest.fn(async ({ clave }) => `https://s3.prueba/subida/${clave}?firma=abc`),
  firmarLectura: jest.fn(async ({ clave }) => `https://s3.prueba/lectura/${clave}?firma=abc`),
}));

const mongoose = require('mongoose');
const request = require('supertest');
const { crearApp } = require('../src/app');
const Usuario = require('../src/models/usuario.model');
const { ROLES } = require('../src/utils/constantes');
const { firmarTokenAcceso } = require('../src/utils/tokens');
const { hashearContrasena } = require('../src/utils/contrasenas');
const { firmarSubida, firmarLectura } = require('../src/config/proveedorAlmacenamiento');
const {
  iniciarBaseDatosEnMemoria,
  limpiarColecciones,
  detenerBaseDatosEnMemoria,
} = require('./ayudantes/baseDatosEnMemoria');

const app = crearApp();

const crearUsuario = async (rol) => {
  const usuario = await Usuario.create({
    nombre: 'Usuario de prueba',
    email: `u${new mongoose.Types.ObjectId()}@correo.com`,
    contrasenaHash: await hashearContrasena('Clave1234'),
    rol,
  });
  return firmarTokenAcceso(usuario);
};

const solicitarSubida = (token, cuerpo) => {
  const peticion = request(app).post('/api/uploads/presign');
  return (token ? peticion.set('Authorization', `Bearer ${token}`) : peticion).send(cuerpo);
};

const solicitarLectura = (token, clave) =>
  request(app).get('/api/uploads/url').query({ clave }).set('Authorization', `Bearer ${token}`);

beforeAll(iniciarBaseDatosEnMemoria, 120000);
afterEach(async () => {
  jest.clearAllMocks();
  await limpiarColecciones();
});
afterAll(detenerBaseDatosEnMemoria);

describe('POST /api/uploads/presign', () => {
  it('el organizador obtiene una URL de subida y una clave dentro de eventos/', async () => {
    const token = await crearUsuario(ROLES.ORGANIZADOR);

    const respuesta = await solicitarSubida(token, { tipoContenido: 'image/png', tamano: 2048 });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.datos.clave).toMatch(/^eventos\/[0-9a-f-]{36}\.png$/);
    expect(respuesta.body.datos.url).toContain(respuesta.body.datos.clave);
    expect(respuesta.body.datos.expiraEnSegundos).toBe(300);
    expect(firmarSubida).toHaveBeenCalledWith(
      expect.objectContaining({ tipoContenido: 'image/png', tamano: 2048, segundos: 300 })
    );
  });

  it('el administrador también puede solicitarla', async () => {
    const token = await crearUsuario(ROLES.ADMINISTRADOR);

    const respuesta = await solicitarSubida(token, { tipoContenido: 'image/jpeg', tamano: 1000 });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.datos.clave).toMatch(/\.jpg$/);
  });

  it('rechaza al asistente con 403', async () => {
    const token = await crearUsuario(ROLES.ASISTENTE);

    const respuesta = await solicitarSubida(token, { tipoContenido: 'image/png', tamano: 2048 });

    expect(respuesta.status).toBe(403);
    expect(firmarSubida).not.toHaveBeenCalled();
  });

  it('rechaza sin sesión con 401', async () => {
    const respuesta = await solicitarSubida(undefined, { tipoContenido: 'image/png', tamano: 2048 });

    expect(respuesta.status).toBe(401);
  });

  it.each([
    ['tipo no permitido', { tipoContenido: 'application/pdf', tamano: 2048 }],
    ['tamaño mayor a 5 MB', { tipoContenido: 'image/png', tamano: 5 * 1024 * 1024 + 1 }],
    ['tamaño cero', { tipoContenido: 'image/png', tamano: 0 }],
    ['sin tamaño', { tipoContenido: 'image/png' }],
  ])('rechaza con 400: %s', async (_caso, cuerpo) => {
    const token = await crearUsuario(ROLES.ORGANIZADOR);

    const respuesta = await solicitarSubida(token, cuerpo);

    expect(respuesta.status).toBe(400);
    expect(firmarSubida).not.toHaveBeenCalled();
  });
});

describe('GET /api/uploads/url', () => {
  it('cualquier usuario autenticado lee una imagen de evento', async () => {
    const token = await crearUsuario(ROLES.ASISTENTE);

    const respuesta = await solicitarLectura(token, 'eventos/abc123.jpg');

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.datos).toMatchObject({ clave: 'eventos/abc123.jpg', expiraEnSegundos: 900 });
    expect(respuesta.body.datos.url).toContain('eventos/abc123.jpg');
  });

  it('el organizador lee un reporte', async () => {
    const token = await crearUsuario(ROLES.ORGANIZADOR);

    const respuesta = await solicitarLectura(token, 'reportes/diario-2026-12-06.pdf');

    expect(respuesta.status).toBe(200);
    expect(firmarLectura).toHaveBeenCalledWith({ clave: 'reportes/diario-2026-12-06.pdf', segundos: 900 });
  });

  it('el asistente no puede leer reportes (403)', async () => {
    const token = await crearUsuario(ROLES.ASISTENTE);

    const respuesta = await solicitarLectura(token, 'reportes/diario-2026-12-06.pdf');

    expect(respuesta.status).toBe(403);
    expect(firmarLectura).not.toHaveBeenCalled();
  });

  it.each([
    ['carpeta no permitida', 'privado/secreto.txt'],
    ['recorrido de directorios', 'eventos/../reportes/x.pdf'],
    ['subcarpetas', 'eventos/a/b.jpg'],
    ['clave vacía', ''],
  ])('rechaza con 400: %s', async (_caso, clave) => {
    const token = await crearUsuario(ROLES.ORGANIZADOR);

    const respuesta = await solicitarLectura(token, clave);

    expect(respuesta.status).toBe(400);
    expect(firmarLectura).not.toHaveBeenCalled();
  });

  it('rechaza sin sesión con 401', async () => {
    const respuesta = await request(app).get('/api/uploads/url').query({ clave: 'eventos/a.jpg' });

    expect(respuesta.status).toBe(401);
  });
});
