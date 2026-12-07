process.env.NODE_ENV = 'test';
process.env.JWT_SECRETO = 'secreto-de-pruebas-con-largo-suficiente';

jest.mock('../src/config/proveedorAlmacenamiento', () => ({
  firmarSubida: jest.fn(),
  firmarLectura: jest.fn(async ({ clave }) => `https://s3.prueba/lectura/${clave}?firma=abc`),
}));
jest.mock('../src/config/proveedorReportes', () => ({ solicitarReporte: jest.fn() }));

const mongoose = require('mongoose');
const request = require('supertest');
const { crearApp } = require('../src/app');
const Usuario = require('../src/models/usuario.model');
const { ROLES } = require('../src/utils/constantes');
const { errorServicioNoDisponible } = require('../src/utils/errorApi');
const { firmarTokenAcceso } = require('../src/utils/tokens');
const { hashearContrasena } = require('../src/utils/contrasenas');
const { solicitarReporte } = require('../src/config/proveedorReportes');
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
  return { id: String(usuario._id), token: firmarTokenAcceso(usuario) };
};

const pedirReporte = (token, cuerpo = {}) => {
  const peticion = request(app).post('/api/reports');
  return (token ? peticion.set('Authorization', `Bearer ${token}`) : peticion).send(cuerpo);
};

beforeAll(iniciarBaseDatosEnMemoria, 120000);
beforeEach(() => {
  solicitarReporte.mockResolvedValue({ clave: 'reportes/org/reporte-1.pdf', formato: 'pdf', eventos: 3 });
});
afterEach(async () => {
  jest.clearAllMocks();
  await limpiarColecciones();
});
afterAll(detenerBaseDatosEnMemoria);

describe('POST /api/reports', () => {
  it('el organizador obtiene su reporte en PDF por defecto con una URL de descarga', async () => {
    const { id, token } = await crearUsuario(ROLES.ORGANIZADOR);

    const respuesta = await pedirReporte(token);

    expect(respuesta.status).toBe(200);
    expect(solicitarReporte).toHaveBeenCalledWith({ organizadorId: id, formato: 'pdf' });
    expect(respuesta.body.datos).toMatchObject({
      clave: 'reportes/org/reporte-1.pdf',
      formato: 'pdf',
      eventos: 3,
      expiraEnSegundos: 900,
    });
    expect(respuesta.body.datos.url).toContain('reportes/org/reporte-1.pdf');
  });

  it('permite pedir el reporte en CSV', async () => {
    const { id, token } = await crearUsuario(ROLES.ORGANIZADOR);

    const respuesta = await pedirReporte(token, { formato: 'csv' });

    expect(respuesta.status).toBe(200);
    expect(solicitarReporte).toHaveBeenCalledWith({ organizadorId: id, formato: 'csv' });
    expect(respuesta.body.datos.formato).toBe('csv');
  });

  it('el administrador puede pedir el reporte de otro organizador', async () => {
    const { token } = await crearUsuario(ROLES.ADMINISTRADOR);
    const organizadorId = String(new mongoose.Types.ObjectId());

    const respuesta = await pedirReporte(token, { organizadorId });

    expect(respuesta.status).toBe(200);
    expect(solicitarReporte).toHaveBeenCalledWith({ organizadorId, formato: 'pdf' });
  });

  it('el organizador no puede pedir el reporte de otro organizador (403)', async () => {
    const { token } = await crearUsuario(ROLES.ORGANIZADOR);

    const respuesta = await pedirReporte(token, { organizadorId: String(new mongoose.Types.ObjectId()) });

    expect(respuesta.status).toBe(403);
    expect(solicitarReporte).not.toHaveBeenCalled();
  });

  it('rechaza al asistente con 403', async () => {
    const { token } = await crearUsuario(ROLES.ASISTENTE);

    const respuesta = await pedirReporte(token);

    expect(respuesta.status).toBe(403);
    expect(solicitarReporte).not.toHaveBeenCalled();
  });

  it('rechaza sin sesión con 401', async () => {
    const respuesta = await pedirReporte(undefined);

    expect(respuesta.status).toBe(401);
  });

  it.each([
    ['formato no permitido', { formato: 'docx' }],
    ['organizadorId inválido', { organizadorId: 'abc' }],
  ])('rechaza con 400: %s', async (_caso, cuerpo) => {
    const { token } = await crearUsuario(ROLES.ORGANIZADOR);

    const respuesta = await pedirReporte(token, cuerpo);

    expect(respuesta.status).toBe(400);
    expect(solicitarReporte).not.toHaveBeenCalled();
  });

  it('responde 502 si el servicio de reportes falla', async () => {
    solicitarReporte.mockRejectedValue(errorServicioNoDisponible('No se pudo generar el reporte'));
    const { token } = await crearUsuario(ROLES.ORGANIZADOR);

    const respuesta = await pedirReporte(token);

    expect(respuesta.status).toBe(502);
    expect(respuesta.body.error).toMatchObject({ codigo: 'SERVICIO_NO_DISPONIBLE' });
  });
});
