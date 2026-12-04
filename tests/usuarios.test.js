process.env.NODE_ENV = 'test';
process.env.JWT_SECRETO = 'secreto-de-pruebas-con-largo-suficiente';

const mongoose = require('mongoose');
const request = require('supertest');
const { crearApp } = require('../src/app');
const Usuario = require('../src/models/usuario.model');
const TokenRefresco = require('../src/models/tokenRefresco.model');
const { ROLES } = require('../src/utils/constantes');
const { firmarTokenAcceso } = require('../src/utils/tokens');
const { hashearContrasena } = require('../src/utils/contrasenas');
const {
  iniciarBaseDatosEnMemoria,
  limpiarColecciones,
  detenerBaseDatosEnMemoria,
} = require('./ayudantes/baseDatosEnMemoria');

const app = crearApp();

const crearUsuario = async (datos = {}) => {
  const usuario = await Usuario.create({
    nombre: 'Usuario de prueba',
    email: `u${new mongoose.Types.ObjectId()}@correo.com`,
    contrasenaHash: await hashearContrasena('Clave1234'),
    ...datos,
  });
  return { usuario, token: firmarTokenAcceso(usuario) };
};

const comoAdministrador = () => crearUsuario({ nombre: 'Admin', rol: ROLES.ADMINISTRADOR });

const llamar = (metodo, ruta, token) => request(app)[metodo](ruta).set('Authorization', `Bearer ${token}`);

beforeAll(iniciarBaseDatosEnMemoria, 120000);
afterEach(limpiarColecciones);
afterAll(detenerBaseDatosEnMemoria);

describe('acceso a /api/users', () => {
  it('exige autenticación', async () => {
    const respuesta = await request(app).get('/api/users');

    expect(respuesta.status).toBe(401);
  });

  it('prohíbe a organizadores y asistentes', async () => {
    const organizador = await crearUsuario({ rol: ROLES.ORGANIZADOR });
    const asistente = await crearUsuario();

    const rutas = [
      ['get', '/api/users'],
      ['get', `/api/users/${asistente.usuario._id}`],
      ['patch', `/api/users/${asistente.usuario._id}/role`],
      ['patch', `/api/users/${asistente.usuario._id}/status`],
    ];

    for (const [metodo, ruta] of rutas) {
      expect((await llamar(metodo, ruta, organizador.token)).status).toBe(403);
      expect((await llamar(metodo, ruta, asistente.token)).status).toBe(403);
    }
  });
});

describe('GET /api/users', () => {
  it('lista los usuarios del más reciente al más antiguo sin datos sensibles', async () => {
    const admin = await comoAdministrador();
    await crearUsuario({ nombre: 'Primera', googleId: 'g-1' });
    await crearUsuario({ nombre: 'Segunda' });

    const respuesta = await llamar('get', '/api/users', admin.token);

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.datos.map((u) => u.nombre)).toEqual(['Segunda', 'Primera', 'Admin']);
    expect(Object.keys(respuesta.body.datos[0]).sort()).toEqual(
      ['correoVerificado', 'creadoEn', 'email', 'estado', 'id', 'nombre', 'rol'].sort()
    );
    expect(respuesta.body.paginacion).toEqual({ pagina: 1, limite: 10, total: 3, totalPaginas: 1 });
  });

  it('pagina los resultados', async () => {
    const admin = await comoAdministrador();
    await Promise.all([1, 2, 3, 4].map((n) => crearUsuario({ nombre: `Usuario ${n}` })));

    const respuesta = await llamar('get', '/api/users?limit=2&page=2', admin.token);

    expect(respuesta.body.datos).toHaveLength(2);
    expect(respuesta.body.paginacion).toEqual({ pagina: 2, limite: 2, total: 5, totalPaginas: 3 });
  });

  it('filtra por rol y por estado', async () => {
    const admin = await comoAdministrador();
    await crearUsuario({ nombre: 'Organizadora', rol: ROLES.ORGANIZADOR });
    await crearUsuario({ nombre: 'Suspendido', estado: 'suspendido' });

    const porRol = await llamar('get', '/api/users?role=organizador', admin.token);
    const porEstado = await llamar('get', '/api/users?status=suspendido', admin.token);

    expect(porRol.body.datos.map((u) => u.nombre)).toEqual(['Organizadora']);
    expect(porEstado.body.datos.map((u) => u.nombre)).toEqual(['Suspendido']);
  });

  it('busca por nombre o correo sin distinguir mayúsculas', async () => {
    const admin = await comoAdministrador();
    await crearUsuario({ nombre: 'María López', email: 'maria@correo.com' });
    await crearUsuario({ nombre: 'Pedro', email: 'pedro@empresa.com' });

    const porNombre = await llamar('get', '/api/users?search=MARÍA', admin.token);
    const porCorreo = await llamar('get', '/api/users?search=empresa', admin.token);

    expect(porNombre.body.datos.map((u) => u.nombre)).toEqual(['María López']);
    expect(porCorreo.body.datos.map((u) => u.nombre)).toEqual(['Pedro']);
  });

  it('trata los caracteres especiales de la búsqueda como texto literal', async () => {
    const admin = await comoAdministrador();

    const respuesta = await llamar('get', '/api/users?search=.*', admin.token);

    expect(respuesta.body.datos).toEqual([]);
  });

  it('rechaza parámetros inválidos', async () => {
    const admin = await comoAdministrador();

    const limiteExcesivo = await llamar('get', '/api/users?limit=100', admin.token);
    const rolInvalido = await llamar('get', '/api/users?role=superusuario', admin.token);
    const paginaInvalida = await llamar('get', '/api/users?page=0', admin.token);

    expect(limiteExcesivo.status).toBe(400);
    expect(rolInvalido.status).toBe(400);
    expect(rolInvalido.body.error.detalles[0]).toMatchObject({ origen: 'query', campo: 'role' });
    expect(paginaInvalida.status).toBe(400);
  });
});

describe('GET /api/users/:id', () => {
  it('devuelve el usuario solicitado', async () => {
    const admin = await comoAdministrador();
    const { usuario } = await crearUsuario({ nombre: 'Buscada' });

    const respuesta = await llamar('get', `/api/users/${usuario._id}`, admin.token);

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.datos.usuario.nombre).toBe('Buscada');
  });

  it('responde 404 si no existe y 400 si el identificador no es válido', async () => {
    const admin = await comoAdministrador();

    const inexistente = await llamar('get', `/api/users/${new mongoose.Types.ObjectId()}`, admin.token);
    const invalido = await llamar('get', '/api/users/abc', admin.token);

    expect(inexistente.status).toBe(404);
    expect(inexistente.body.error.mensaje).toBe('El usuario no existe');
    expect(invalido.status).toBe(400);
  });
});

describe('PATCH /api/users/:id/role', () => {
  it('cambia el rol y se aplica de inmediato', async () => {
    const admin = await comoAdministrador();
    const objetivo = await crearUsuario();
    expect((await llamar('get', '/api/users', objetivo.token)).status).toBe(403);

    const respuesta = await llamar('patch', `/api/users/${objetivo.usuario._id}/role`, admin.token).send({
      rol: ROLES.ADMINISTRADOR,
    });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.datos.usuario.rol).toBe(ROLES.ADMINISTRADOR);
    expect((await Usuario.findById(objetivo.usuario._id)).rol).toBe(ROLES.ADMINISTRADOR);
    expect((await llamar('get', '/api/users', objetivo.token)).status).toBe(200);
  });

  it('rechaza un rol inválido y no cambia nada', async () => {
    const admin = await comoAdministrador();
    const objetivo = await crearUsuario();

    const respuesta = await llamar('patch', `/api/users/${objetivo.usuario._id}/role`, admin.token).send({
      rol: 'superusuario',
    });

    expect(respuesta.status).toBe(400);
    expect((await Usuario.findById(objetivo.usuario._id)).rol).toBe(ROLES.ASISTENTE);
  });

  it('no permite al administrador cambiar su propio rol', async () => {
    const admin = await comoAdministrador();

    const respuesta = await llamar('patch', `/api/users/${admin.usuario._id}/role`, admin.token).send({
      rol: ROLES.ASISTENTE,
    });

    expect(respuesta.status).toBe(403);
    expect(respuesta.body.error.mensaje).toBe('No puedes cambiar el rol de tu propia cuenta');
    expect((await Usuario.findById(admin.usuario._id)).rol).toBe(ROLES.ADMINISTRADOR);
  });

  it('responde 404 si el usuario no existe', async () => {
    const admin = await comoAdministrador();

    const respuesta = await llamar('patch', `/api/users/${new mongoose.Types.ObjectId()}/role`, admin.token).send({
      rol: ROLES.ORGANIZADOR,
    });

    expect(respuesta.status).toBe(404);
  });
});

describe('PATCH /api/users/:id/status', () => {
  it('suspende al usuario: bloquea su token, su login y sus sesiones de refresco', async () => {
    const admin = await comoAdministrador();
    const objetivo = await crearUsuario();
    await TokenRefresco.create({
      usuario: objetivo.usuario._id,
      tokenHash: 'hash-de-sesion',
      expiraEn: new Date(Date.now() + 100000),
    });

    const respuesta = await llamar('patch', `/api/users/${objetivo.usuario._id}/status`, admin.token).send({
      estado: 'suspendido',
    });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.datos.usuario.estado).toBe('suspendido');
    expect((await llamar('get', '/api/auth/me', objetivo.token)).status).toBe(403);
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: objetivo.usuario.email, contrasena: 'Clave1234' });
    expect(login.status).toBe(403);
    expect(await TokenRefresco.countDocuments({ usuario: objetivo.usuario._id, revocadoEn: null })).toBe(0);
  });

  it('reactiva al usuario suspendido', async () => {
    const admin = await comoAdministrador();
    const objetivo = await crearUsuario({ estado: 'suspendido' });

    const respuesta = await llamar('patch', `/api/users/${objetivo.usuario._id}/status`, admin.token).send({
      estado: 'activo',
    });

    expect(respuesta.status).toBe(200);
    expect((await llamar('get', '/api/auth/me', objetivo.token)).status).toBe(200);
  });

  it('no permite al administrador suspenderse a sí mismo ni usar un estado inválido', async () => {
    const admin = await comoAdministrador();

    const aSiMismo = await llamar('patch', `/api/users/${admin.usuario._id}/status`, admin.token).send({
      estado: 'suspendido',
    });
    const invalido = await llamar('patch', `/api/users/${admin.usuario._id}/status`, admin.token).send({
      estado: 'borrado',
    });

    expect(aSiMismo.status).toBe(403);
    expect(aSiMismo.body.error.mensaje).toBe('No puedes cambiar el estado de tu propia cuenta');
    expect(invalido.status).toBe(400);
    expect((await Usuario.findById(admin.usuario._id)).estado).toBe('activo');
  });
});
