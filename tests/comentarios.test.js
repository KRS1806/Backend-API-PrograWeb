process.env.NODE_ENV = 'test';
process.env.JWT_SECRETO = 'secreto-de-pruebas-con-largo-suficiente';

const mongoose = require('mongoose');
const request = require('supertest');
const { crearApp } = require('../src/app');
const Usuario = require('../src/models/usuario.model');
const Categoria = require('../src/models/categoria.model');
const Evento = require('../src/models/evento.model');
const Reservacion = require('../src/models/reservacion.model');
const Comentario = require('../src/models/comentario.model');
const { ROLES, ESTADOS_EVENTO, ESTADOS_RESERVACION } = require('../src/utils/constantes');
const { firmarTokenAcceso } = require('../src/utils/tokens');
const {
  iniciarBaseDatosEnMemoria,
  limpiarColecciones,
  detenerBaseDatosEnMemoria,
} = require('./ayudantes/baseDatosEnMemoria');

const app = crearApp();

const DIA = 24 * 60 * 60 * 1000;
const nuevoId = () => new mongoose.Types.ObjectId();

const crearUsuario = async (rol = ROLES.ASISTENTE, nombre = 'Ana Pérez') => {
  const usuario = await Usuario.create({
    nombre,
    email: `u${nuevoId()}@correo.com`,
    contrasenaHash: 'hash-de-prueba',
    rol,
  });
  return { usuario, token: firmarTokenAcceso(usuario) };
};

const crearEvento = async (extra = {}) => {
  const categoria = await Categoria.create({ nombre: `Categoría ${nuevoId()}` });
  return Evento.create({
    nombre: 'Concierto de verano',
    descripcion: 'Un concierto al aire libre para toda la familia',
    categoria: categoria._id,
    ubicacion: { direccion: 'Parque central', ciudad: 'San José' },
    fecha: new Date(Date.now() - 2 * DIA),
    capacidadMaxima: 10,
    estado: ESTADOS_EVENTO.PUBLICADO,
    organizador: nuevoId(),
    ...extra,
  });
};

const reservarEvento = (evento, usuario, estado = ESTADOS_RESERVACION.CONFIRMADA) =>
  Reservacion.create({ evento: evento._id, usuario: usuario._id, estado });

const asistenteConReservacion = async (evento, nombre) => {
  const sesion = await crearUsuario(ROLES.ASISTENTE, nombre);
  await reservarEvento(evento, sesion.usuario);
  return sesion;
};

const conSesion = (peticion, token) => (token ? peticion.set('Authorization', `Bearer ${token}`) : peticion);
const comentar = (token, evento, cuerpo) =>
  conSesion(request(app).post(`/api/events/${evento._id ?? evento}/comments`), token).send(cuerpo);
const listar = (evento, consulta = '') => request(app).get(`/api/events/${evento._id ?? evento}/comments${consulta}`);
const editar = (token, id, cuerpo) => conSesion(request(app).patch(`/api/comments/${id}`), token).send(cuerpo);
const eliminar = (token, id) => conSesion(request(app).delete(`/api/comments/${id}`), token);

beforeAll(iniciarBaseDatosEnMemoria, 120000);
afterEach(limpiarColecciones);
afterAll(detenerBaseDatosEnMemoria);

describe('POST /api/events/:id/comments', () => {
  it('permite comentar y calificar a quien reservó un evento que ya ocurrió', async () => {
    const evento = await crearEvento();
    const { usuario, token } = await asistenteConReservacion(evento);

    const respuesta = await comentar(token, evento, { calificacion: 5, texto: '  Muy buen evento  ' });

    expect(respuesta.status).toBe(201);
    expect(respuesta.body.datos.comentario).toMatchObject({
      calificacion: 5,
      texto: 'Muy buen evento',
      autor: { id: String(usuario._id), nombre: 'Ana Pérez' },
    });
  });

  it('el texto es opcional', async () => {
    const evento = await crearEvento();
    const { token } = await asistenteConReservacion(evento);

    expect((await comentar(token, evento, { calificacion: 3 })).status).toBe(201);
  });

  it('rechaza a quien no reservó o canceló su reservación', async () => {
    const evento = await crearEvento();
    const sinReserva = await crearUsuario();
    const cancelada = await crearUsuario();
    await reservarEvento(evento, cancelada.usuario, ESTADOS_RESERVACION.CANCELADA);

    const respuesta = await comentar(sinReserva.token, evento, { calificacion: 5 });

    expect(respuesta.status).toBe(403);
    expect(respuesta.body.error.mensaje).toBe('Solo quienes reservaron este evento pueden comentarlo');
    expect((await comentar(cancelada.token, evento, { calificacion: 5 })).status).toBe(403);
    expect(await Comentario.countDocuments()).toBe(0);
  });

  it('rechaza comentar un evento que todavía no ocurre o que fue cancelado', async () => {
    const futuro = await crearEvento({ fecha: new Date(Date.now() + DIA) });
    const cancelado = await crearEvento({ estado: ESTADOS_EVENTO.CANCELADO });
    const sesionFuturo = await asistenteConReservacion(futuro);
    const sesionCancelado = await asistenteConReservacion(cancelado);

    const delFuturo = await comentar(sesionFuturo.token, futuro, { calificacion: 5 });
    const delCancelado = await comentar(sesionCancelado.token, cancelado, { calificacion: 5 });

    expect(delFuturo.status).toBe(409);
    expect(delFuturo.body.error.mensaje).toBe('Solo puedes comentar un evento que ya ocurrió');
    expect(delCancelado.status).toBe(409);
    expect(delCancelado.body.error.mensaje).toBe('No se puede comentar un evento cancelado');
  });

  it('permite un solo comentario por persona y evento', async () => {
    const evento = await crearEvento();
    const { token } = await asistenteConReservacion(evento);
    await comentar(token, evento, { calificacion: 4 });

    const segundo = await comentar(token, evento, { calificacion: 1 });

    expect(segundo.status).toBe(409);
    expect(segundo.body.error.mensaje).toBe('Ya comentaste este evento');
    expect(await Comentario.countDocuments()).toBe(1);
  });

  it('valida la calificación y el texto', async () => {
    const evento = await crearEvento();
    const { token } = await asistenteConReservacion(evento);

    for (const cuerpo of [{}, { calificacion: 0 }, { calificacion: 6 }, { calificacion: 3.5 }, { calificacion: '5' }, { calificacion: 4, texto: 'a'.repeat(1001) }]) {
      expect((await comentar(token, evento, cuerpo)).status).toBe(400);
    }
    expect(await Comentario.countDocuments()).toBe(0);
  });

  it('exige sesión y responde 404 si el evento no existe o es un borrador', async () => {
    const borrador = await crearEvento({ estado: ESTADOS_EVENTO.BORRADOR });
    const { token } = await crearUsuario();

    expect((await comentar(null, borrador, { calificacion: 5 })).status).toBe(401);
    expect((await comentar(token, nuevoId(), { calificacion: 5 })).status).toBe(404);
    expect((await comentar(token, borrador, { calificacion: 5 })).status).toBe(404);
    expect((await comentar(token, 'abc', { calificacion: 5 })).status).toBe(400);
  });
});

describe('GET /api/events/:id/comments', () => {
  it('lista sin sesión los comentarios del más reciente al más antiguo, con promedio y total', async () => {
    const evento = await crearEvento();
    const ana = await asistenteConReservacion(evento, 'Ana');
    const luis = await asistenteConReservacion(evento, 'Luis');
    await comentar(ana.token, evento, { calificacion: 5, texto: 'Excelente' });
    await comentar(luis.token, evento, { calificacion: 4 });

    const respuesta = await listar(evento);

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.datos.map((c) => c.autor.nombre)).toEqual(['Luis', 'Ana']);
    expect(respuesta.body.resumen).toEqual({ promedio: 4.5, total: 2 });
    expect(respuesta.body.paginacion).toEqual({ pagina: 1, limite: 10, total: 2, totalPaginas: 1 });
  });

  it('el promedio considera todos los comentarios aunque la página sea más corta', async () => {
    const evento = await crearEvento();
    for (const calificacion of [5, 4, 1]) {
      const { token } = await asistenteConReservacion(evento);
      await comentar(token, evento, { calificacion });
    }

    const respuesta = await listar(evento, '?limit=1&page=2');

    expect(respuesta.body.datos).toHaveLength(1);
    expect(respuesta.body.resumen).toEqual({ promedio: 3.3, total: 3 });
    expect(respuesta.body.paginacion).toMatchObject({ total: 3, totalPaginas: 3 });
  });

  it('un evento sin comentarios no tiene promedio', async () => {
    const respuesta = await listar(await crearEvento());

    expect(respuesta.body.datos).toEqual([]);
    expect(respuesta.body.resumen).toEqual({ promedio: null, total: 0 });
  });

  it('responde 404 si el evento no existe, 400 con id o parámetros inválidos', async () => {
    const evento = await crearEvento();

    expect((await listar(nuevoId())).status).toBe(404);
    expect((await listar('abc')).status).toBe(400);
    expect((await listar(evento, '?limit=500')).status).toBe(400);
  });
});

describe('PATCH /api/comments/:id', () => {
  const crearComentarioPropio = async () => {
    const evento = await crearEvento();
    const autor = await asistenteConReservacion(evento);
    const respuesta = await comentar(autor.token, evento, { calificacion: 3, texto: 'Normal' });
    return { evento, autor, id: respuesta.body.datos.comentario.id };
  };

  it('el autor edita su calificación y su texto', async () => {
    const { autor, id } = await crearComentarioPropio();

    const respuesta = await editar(autor.token, id, { calificacion: 5, texto: 'Mejor de lo esperado' });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.datos.comentario).toMatchObject({ calificacion: 5, texto: 'Mejor de lo esperado' });
  });

  it('solo edita el autor: ni otra persona ni un administrador', async () => {
    const { id } = await crearComentarioPropio();
    const otro = await crearUsuario();
    const admin = await crearUsuario(ROLES.ADMINISTRADOR);

    expect((await editar(otro.token, id, { calificacion: 1 })).status).toBe(403);
    expect((await editar(admin.token, id, { calificacion: 1 })).status).toBe(403);
    expect((await Comentario.findById(id)).calificacion).toBe(3);
  });

  it('valida el cuerpo y responde 404 si no existe', async () => {
    const { autor, id } = await crearComentarioPropio();

    expect((await editar(autor.token, id, {})).status).toBe(400);
    expect((await editar(autor.token, id, { calificacion: 9 })).status).toBe(400);
    expect((await editar(autor.token, nuevoId(), { calificacion: 4 })).status).toBe(404);
    expect((await editar(null, id, { calificacion: 4 })).status).toBe(401);
  });
});

describe('DELETE /api/comments/:id', () => {
  const crearComentarioPropio = async () => {
    const evento = await crearEvento();
    const autor = await asistenteConReservacion(evento);
    const respuesta = await comentar(autor.token, evento, { calificacion: 2 });
    return { evento, autor, id: respuesta.body.datos.comentario.id };
  };

  it('el autor elimina su comentario y el promedio se actualiza', async () => {
    const { evento, autor, id } = await crearComentarioPropio();

    const respuesta = await eliminar(autor.token, id);

    expect(respuesta.status).toBe(200);
    expect(await Comentario.countDocuments()).toBe(0);
    expect((await listar(evento)).body.resumen).toEqual({ promedio: null, total: 0 });
  });

  it('el administrador puede eliminar cualquier comentario para moderar', async () => {
    const { id } = await crearComentarioPropio();
    const admin = await crearUsuario(ROLES.ADMINISTRADOR);

    expect((await eliminar(admin.token, id)).status).toBe(200);
    expect(await Comentario.countDocuments()).toBe(0);
  });

  it('otra persona no puede eliminarlo y exige sesión', async () => {
    const { id } = await crearComentarioPropio();
    const otro = await crearUsuario();

    expect((await eliminar(otro.token, id)).status).toBe(403);
    expect((await eliminar(null, id)).status).toBe(401);
    expect((await eliminar(otro.token, nuevoId())).status).toBe(404);
    expect(await Comentario.countDocuments()).toBe(1);
  });

  it('después de eliminarlo el autor puede volver a comentar', async () => {
    const { evento, autor, id } = await crearComentarioPropio();
    await eliminar(autor.token, id);

    expect((await comentar(autor.token, evento, { calificacion: 5 })).status).toBe(201);
  });
});
