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
const Categoria = require('../src/models/categoria.model');
const Evento = require('../src/models/evento.model');
const { ROLES, ESTADOS_EVENTO } = require('../src/utils/constantes');
const { firmarTokenAcceso } = require('../src/utils/tokens');
const { hashearContrasena } = require('../src/utils/contrasenas');
const { firmarLectura } = require('../src/config/proveedorAlmacenamiento');
const {
  iniciarBaseDatosEnMemoria,
  limpiarColecciones,
  detenerBaseDatosEnMemoria,
} = require('./ayudantes/baseDatosEnMemoria');

const app = crearApp();

const DIA = 24 * 60 * 60 * 1000;
const enDias = (dias) => new Date(Date.now() + dias * DIA);
const nuevoId = () => new mongoose.Types.ObjectId();
const CLAVE_VALIDA = 'eventos/3f2b8c1a-9d4e-4f6a-8b7c-1e2d3f4a5b6c.jpg';

const crearUsuario = async (rol) => {
  const usuario = await Usuario.create({
    nombre: `Usuario ${rol}`,
    email: `u${nuevoId()}@correo.com`,
    contrasenaHash: await hashearContrasena('Clave1234'),
    rol,
  });
  return { usuario, token: firmarTokenAcceso(usuario) };
};

const datosEvento = (categoria, extra = {}) => ({
  nombre: 'Concierto de verano',
  descripcion: 'Un concierto al aire libre para toda la familia',
  categoria: String(categoria._id),
  ubicacion: { direccion: 'Parque central', ciudad: 'San José' },
  fecha: enDias(10).toISOString(),
  capacidadMaxima: 100,
  precio: 5000,
  ...extra,
});

beforeAll(iniciarBaseDatosEnMemoria, 120000);
afterEach(async () => {
  jest.clearAllMocks();
  await limpiarColecciones();
});
afterAll(detenerBaseDatosEnMemoria);

describe('Imagen de eventos', () => {
  it('crea un evento con imagen y devuelve la clave y una URL firmada de lectura', async () => {
    const { token } = await crearUsuario(ROLES.ORGANIZADOR);
    const categoria = await Categoria.create({ nombre: 'Música' });

    const respuesta = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send(datosEvento(categoria, { imagenClave: CLAVE_VALIDA }));

    expect(respuesta.status).toBe(201);
    expect(respuesta.body.datos.evento).toMatchObject({
      imagenClave: CLAVE_VALIDA,
      imagenUrl: `https://s3.prueba/lectura/${CLAVE_VALIDA}?firma=abc`,
    });
    expect(firmarLectura).toHaveBeenCalledWith(expect.objectContaining({ clave: CLAVE_VALIDA }));
  });

  it('rechaza claves fuera de la carpeta de eventos o con otro formato', async () => {
    const { token } = await crearUsuario(ROLES.ORGANIZADOR);
    const categoria = await Categoria.create({ nombre: 'Música' });

    for (const imagenClave of ['reportes/3f2b8c1a-9d4e-4f6a-8b7c-1e2d3f4a5b6c.jpg', 'eventos/../reportes/x.jpg', 'eventos/foto.gif']) {
      const respuesta = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${token}`)
        .send(datosEvento(categoria, { imagenClave }));

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.error.codigo).toBe('SOLICITUD_INVALIDA');
    }
  });

  it('el catálogo público devuelve la URL de la imagen sin sesión y null si no tiene', async () => {
    const { usuario } = await crearUsuario(ROLES.ORGANIZADOR);
    const categoria = await Categoria.create({ nombre: 'Música' });
    const base = { ...datosEvento(categoria), fecha: enDias(10), organizador: usuario._id, estado: ESTADOS_EVENTO.PUBLICADO };
    await Evento.create({ ...base, nombre: 'Con imagen', imagenClave: CLAVE_VALIDA });
    await Evento.create({ ...base, nombre: 'Sin imagen' });

    const respuesta = await request(app).get('/api/events?sort=name');

    expect(respuesta.status).toBe(200);
    const [conImagen, sinImagen] = respuesta.body.datos;
    expect(conImagen.imagenUrl).toBe(`https://s3.prueba/lectura/${CLAVE_VALIDA}?firma=abc`);
    expect(sinImagen).toMatchObject({ imagenClave: null, imagenUrl: null });
  });

  it('editar con imagenClave null quita la imagen', async () => {
    const { usuario, token } = await crearUsuario(ROLES.ORGANIZADOR);
    const categoria = await Categoria.create({ nombre: 'Música' });
    const evento = await Evento.create({
      ...datosEvento(categoria),
      fecha: enDias(10),
      organizador: usuario._id,
      imagenClave: CLAVE_VALIDA,
    });

    const respuesta = await request(app)
      .patch(`/api/events/${evento._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ imagenClave: null });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.datos.evento).toMatchObject({ imagenClave: null, imagenUrl: null });
  });
});
