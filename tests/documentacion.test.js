process.env.NODE_ENV = 'test';
process.env.JWT_SECRETO = 'secreto-de-pruebas-con-largo-suficiente';

const request = require('supertest');
const { crearApp } = require('../src/app');
const { crearEspecificacion } = require('../src/config/swagger');

const app = crearApp();

const OPERACIONES_ESPERADAS = [
  'GET /health',
  'POST /auth/register',
  'POST /auth/verify-email',
  'POST /auth/resend-verification',
  'POST /auth/forgot-password',
  'POST /auth/reset-password',
  'POST /auth/login',
  'POST /auth/google',
  'POST /auth/renew',
  'POST /auth/logout',
  'GET /auth/me',
  'GET /users',
  'GET /users/{id}',
  'PATCH /users/{id}/role',
  'PATCH /users/{id}/status',
  'GET /categories',
  'POST /categories',
  'PATCH /categories/{id}',
  'DELETE /categories/{id}',
  'GET /events',
  'POST /events',
  'GET /events/mine',
  'GET /events/{id}',
  'PATCH /events/{id}',
  'POST /events/{id}/publish',
  'POST /events/{id}/cancel',
  'GET /events/{id}/reservations',
  'GET /events/{id}/comments',
  'POST /events/{id}/comments',
  'POST /reservations',
  'GET /reservations',
  'GET /reservations/{id}',
  'POST /reservations/{id}/cancel',
  'GET /tickets',
  'GET /tickets/{id}',
  'POST /tickets/validate',
  'PATCH /comments/{id}',
  'DELETE /comments/{id}',
  'GET /dashboard/organizer',
  'GET /dashboard/admin',
  'GET /admin/events',
  'GET /admin/reservations',
  'GET /admin/comments',
  'POST /uploads/presign',
  'GET /uploads/url',
  'POST /reports',
];

const METODOS_HTTP = ['get', 'post', 'patch', 'put', 'delete'];

const listarOperaciones = (especificacion) =>
  Object.entries(especificacion.paths).flatMap(([ruta, metodos]) =>
    Object.keys(metodos)
      .filter((metodo) => METODOS_HTTP.includes(metodo))
      .map((metodo) => `${metodo.toUpperCase()} ${ruta}`)
  );

const recolectarReferencias = (nodo, referencias = []) => {
  if (Array.isArray(nodo)) nodo.forEach((elemento) => recolectarReferencias(elemento, referencias));
  else if (nodo && typeof nodo === 'object') {
    Object.entries(nodo).forEach(([clave, valor]) => {
      if (clave === '$ref') referencias.push(valor);
      else recolectarReferencias(valor, referencias);
    });
  }
  return referencias;
};

const resolverReferencia = (especificacion, referencia) =>
  referencia
    .replace('#/', '')
    .split('/')
    .reduce((nodo, clave) => nodo?.[clave], especificacion);

describe('especificación de la API', () => {
  const especificacion = crearEspecificacion();

  it('documenta todas las operaciones de la API', () => {
    expect(listarOperaciones(especificacion).sort()).toEqual([...OPERACIONES_ESPERADAS].sort());
  });

  it('todas las referencias $ref apuntan a un componente que existe', () => {
    const faltantes = recolectarReferencias(especificacion).filter(
      (referencia) => resolverReferencia(especificacion, referencia) === undefined
    );

    expect(faltantes).toEqual([]);
  });

  it('cada operación tiene resumen, etiqueta y respuesta de éxito', () => {
    const incompletas = Object.entries(especificacion.paths).flatMap(([ruta, metodos]) =>
      Object.entries(metodos)
        .filter(([metodo]) => METODOS_HTTP.includes(metodo))
        .filter(([, operacion]) => !operacion.summary || !operacion.tags?.length || !Object.keys(operacion.responses).some((codigo) => codigo.startsWith('2')))
        .map(([metodo]) => `${metodo.toUpperCase()} ${ruta}`)
    );

    expect(incompletas).toEqual([]);
  });

  it('las rutas protegidas declaran el esquema de seguridad bearerAuth', () => {
    const rutasProtegidas = ['GET /auth/me', 'GET /users', 'POST /events', 'POST /reservations', 'GET /tickets', 'GET /dashboard/admin'];

    rutasProtegidas.forEach((clave) => {
      const [metodo, ruta] = clave.split(' ');
      expect(especificacion.paths[ruta][metodo.toLowerCase()].security).toEqual([{ bearerAuth: [] }]);
    });
  });
});

describe('GET /docs', () => {
  it('sirve la interfaz de Swagger UI con la especificación de la API', async () => {
    const respuesta = await request(app).get('/docs/');

    expect(respuesta.status).toBe(200);
    expect(respuesta.headers['content-type']).toMatch(/text\/html/);
    expect(respuesta.text).toContain('swagger-ui');
    expect(respuesta.text).toContain('EventHub API');
  });

  it('no aplica la política de contenido global, que bloquearía los scripts de Swagger UI', async () => {
    const docs = await request(app).get('/docs/');
    const api = await request(app).get('/api/health');

    expect(docs.headers['content-security-policy']).toBeUndefined();
    expect(api.headers['content-security-policy']).toBeDefined();
  });
});
