process.env.NODE_ENV = 'test';
process.env.JWT_SECRETO = 'secreto-de-pruebas-con-largo-suficiente';

const mongoose = require('mongoose');
const request = require('supertest');
const { crearApp } = require('../src/app');
const Usuario = require('../src/models/usuario.model');
const Categoria = require('../src/models/categoria.model');
const Evento = require('../src/models/evento.model');
const { ROLES } = require('../src/utils/constantes');
const { firmarTokenAcceso } = require('../src/utils/tokens');
const { hashearContrasena } = require('../src/utils/contrasenas');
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

const comoAdministrador = () => crearUsuario(ROLES.ADMINISTRADOR);

const crearCategoria = (token, cuerpo) =>
  request(app).post('/api/categories').set('Authorization', `Bearer ${token}`).send(cuerpo);

beforeAll(iniciarBaseDatosEnMemoria, 120000);
afterEach(limpiarColecciones);
afterAll(detenerBaseDatosEnMemoria);

describe('GET /api/categories', () => {
  it('lista las categorías ordenadas por nombre sin requerir sesión', async () => {
    await Categoria.create([{ nombre: 'Teatro' }, { nombre: 'Arte', descripcion: 'Exposiciones' }]);

    const respuesta = await request(app).get('/api/categories');

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.datos.categorias.map((c) => c.nombre)).toEqual(['Arte', 'Teatro']);
    expect(respuesta.body.datos.categorias[0]).toMatchObject({ descripcion: 'Exposiciones' });
    expect(respuesta.body.datos.categorias[0].id).toBeDefined();
  });
});

describe('POST /api/categories', () => {
  it('el administrador crea una categoría', async () => {
    const token = await comoAdministrador();

    const respuesta = await crearCategoria(token, { nombre: '  Música ', descripcion: 'Conciertos' });

    expect(respuesta.status).toBe(201);
    expect(respuesta.body.datos.categoria).toMatchObject({ nombre: 'Música', descripcion: 'Conciertos' });
    expect(await Categoria.countDocuments()).toBe(1);
  });

  it('rechaza un nombre repetido sin distinguir mayúsculas ni tildes', async () => {
    const token = await comoAdministrador();
    await crearCategoria(token, { nombre: 'Música' });

    const respuesta = await crearCategoria(token, { nombre: 'musica' });

    expect(respuesta.status).toBe(409);
    expect(respuesta.body.error.mensaje).toBe('Ya existe una categoría con ese nombre');
    expect(await Categoria.countDocuments()).toBe(1);
  });

  it('valida el cuerpo', async () => {
    const token = await comoAdministrador();

    const respuesta = await crearCategoria(token, { nombre: 'A' });

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.error.detalles[0].campo).toBe('nombre');
  });

  it('rechaza sin sesión y a quien no es administrador', async () => {
    const organizador = await crearUsuario(ROLES.ORGANIZADOR);

    expect((await request(app).post('/api/categories').send({ nombre: 'Música' })).status).toBe(401);
    expect((await crearCategoria(organizador, { nombre: 'Música' })).status).toBe(403);
    expect(await Categoria.countDocuments()).toBe(0);
  });
});

describe('PATCH /api/categories/:id', () => {
  const editar = (token, id, cuerpo) =>
    request(app).patch(`/api/categories/${id}`).set('Authorization', `Bearer ${token}`).send(cuerpo);

  it('edita el nombre y la descripción', async () => {
    const token = await comoAdministrador();
    const { _id } = await Categoria.create({ nombre: 'Musica' });

    const respuesta = await editar(token, _id, { nombre: 'Música', descripcion: 'En vivo' });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.datos.categoria).toMatchObject({ nombre: 'Música', descripcion: 'En vivo' });
  });

  it('rechaza un nombre que ya usa otra categoría', async () => {
    const token = await comoAdministrador();
    await Categoria.create({ nombre: 'Arte' });
    const { _id } = await Categoria.create({ nombre: 'Teatro' });

    const respuesta = await editar(token, _id, { nombre: 'arte' });

    expect(respuesta.status).toBe(409);
  });

  it('responde 404 si no existe, 400 si el cuerpo está vacío o el id es inválido', async () => {
    const token = await comoAdministrador();
    const { _id } = await Categoria.create({ nombre: 'Arte' });

    expect((await editar(token, new mongoose.Types.ObjectId(), { nombre: 'Otra' })).status).toBe(404);
    expect((await editar(token, _id, {})).status).toBe(400);
    expect((await editar(token, 'no-es-un-id', { nombre: 'Otra' })).status).toBe(400);
  });

  it('rechaza a quien no es administrador', async () => {
    const asistente = await crearUsuario(ROLES.ASISTENTE);
    const { _id } = await Categoria.create({ nombre: 'Arte' });

    expect((await editar(asistente, _id, { nombre: 'Otra' })).status).toBe(403);
    expect((await Categoria.findById(_id)).nombre).toBe('Arte');
  });
});

describe('DELETE /api/categories/:id', () => {
  const eliminar = (token, id) =>
    request(app).delete(`/api/categories/${id}`).set('Authorization', `Bearer ${token}`);

  it('elimina una categoría sin eventos', async () => {
    const token = await comoAdministrador();
    const { _id } = await Categoria.create({ nombre: 'Arte' });

    const respuesta = await eliminar(token, _id);

    expect(respuesta.status).toBe(200);
    expect(await Categoria.countDocuments()).toBe(0);
  });

  it('no elimina una categoría con eventos asociados', async () => {
    const token = await comoAdministrador();
    const categoria = await Categoria.create({ nombre: 'Arte' });
    await Evento.create({
      nombre: 'Feria',
      descripcion: 'Feria de arte',
      fecha: new Date(Date.now() + 86400000),
      ubicacion: { direccion: 'Plaza', ciudad: 'San José' },
      capacidadMaxima: 10,
      categoria: categoria._id,
      organizador: new mongoose.Types.ObjectId(),
    });

    const respuesta = await eliminar(token, categoria._id);

    expect(respuesta.status).toBe(409);
    expect(respuesta.body.error.mensaje).toBe('No se puede eliminar una categoría que tiene eventos asociados');
    expect(await Categoria.countDocuments()).toBe(1);
  });

  it('responde 404 si no existe y 403 a quien no es administrador', async () => {
    const token = await comoAdministrador();
    const asistente = await crearUsuario(ROLES.ASISTENTE);
    const { _id } = await Categoria.create({ nombre: 'Arte' });

    expect((await eliminar(token, new mongoose.Types.ObjectId())).status).toBe(404);
    expect((await eliminar(asistente, _id)).status).toBe(403);
    expect(await Categoria.countDocuments()).toBe(1);
  });
});
