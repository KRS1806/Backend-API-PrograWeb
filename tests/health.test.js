process.env.NODE_ENV = 'test';

const request = require('supertest');
const { crearApp } = require('../src/app');

describe('GET /api/health', () => {
  const app = crearApp();

  it('responde que la API está activa', async () => {
    const respuesta = await request(app).get('/api/health');

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.exito).toBe(true);
    expect(respuesta.body.datos.estado).toBe('activo');
  });

  it('responde en español y con la estructura de error en rutas inexistentes', async () => {
    const respuesta = await request(app).get('/api/no-existe');

    expect(respuesta.status).toBe(404);
    expect(respuesta.body).toEqual({
      exito: false,
      error: { codigo: 'NO_ENCONTRADO', mensaje: 'La ruta GET /api/no-existe no existe' },
    });
  });

  it('rechaza un JSON mal formado con 400', async () => {
    const respuesta = await request(app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send('{malo');

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.error.codigo).toBe('JSON_INVALIDO');
  });
});
