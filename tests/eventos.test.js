process.env.NODE_ENV = 'test';
process.env.JWT_SECRETO = 'secreto-de-pruebas-con-largo-suficiente';

const mongoose = require('mongoose');
const request = require('supertest');
const { crearApp } = require('../src/app');
const Usuario = require('../src/models/usuario.model');
const Categoria = require('../src/models/categoria.model');
const Evento = require('../src/models/evento.model');
const { ROLES, ESTADOS_EVENTO } = require('../src/utils/constantes');
const { firmarTokenAcceso } = require('../src/utils/tokens');
const { hashearContrasena } = require('../src/utils/contrasenas');
const {
  iniciarBaseDatosEnMemoria,
  limpiarColecciones,
  detenerBaseDatosEnMemoria,
} = require('./ayudantes/baseDatosEnMemoria');

const app = crearApp();

const DIA = 24 * 60 * 60 * 1000;
const enDias = (dias) => new Date(Date.now() + dias * DIA);
const nuevoId = () => new mongoose.Types.ObjectId();

const crearUsuario = async (rol) => {
  const usuario = await Usuario.create({
    nombre: `Usuario ${rol}`,
    email: `u${nuevoId()}@correo.com`,
    contrasenaHash: await hashearContrasena('Clave1234'),
    rol,
  });
  return { usuario, token: firmarTokenAcceso(usuario) };
};

const crearCategoria = (nombre = 'Música') => Categoria.create({ nombre });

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

const crearEventoEnBd = (organizador, categoria, extra = {}) =>
  Evento.create({
    ...datosEvento(categoria),
    fecha: enDias(10),
    organizador: organizador._id,
    ...extra,
  });

const conSesion = (peticion, token) => (token ? peticion.set('Authorization', `Bearer ${token}`) : peticion);

beforeAll(iniciarBaseDatosEnMemoria, 120000);
afterEach(limpiarColecciones);
afterAll(detenerBaseDatosEnMemoria);

describe('POST /api/events', () => {
  const crear = (token, cuerpo) => conSesion(request(app).post('/api/events'), token).send(cuerpo);

  it('el organizador crea un evento en borrador con todos los espacios disponibles', async () => {
    const { usuario, token } = await crearUsuario(ROLES.ORGANIZADOR);
    const categoria = await crearCategoria();

    const respuesta = await crear(token, datosEvento(categoria));

    expect(respuesta.status).toBe(201);
    expect(respuesta.body.datos.evento).toMatchObject({
      nombre: 'Concierto de verano',
      estado: ESTADOS_EVENTO.BORRADOR,
      capacidadMaxima: 100,
      espaciosDisponibles: 100,
      precio: 5000,
      categoria: { nombre: 'Música' },
      organizador: { id: String(usuario._id) },
    });
  });

  it('el evento es gratuito si no se envía precio', async () => {
    const { token } = await crearUsuario(ROLES.ORGANIZADOR);
    const categoria = await crearCategoria();
    const { precio, ...sinPrecio } = datosEvento(categoria);

    const respuesta = await crear(token, sinPrecio);

    expect(respuesta.body.datos.evento.precio).toBe(0);
  });

  it('ignora el estado y el organizador que venga en el cuerpo', async () => {
    const { usuario, token } = await crearUsuario(ROLES.ORGANIZADOR);
    const categoria = await crearCategoria();

    const respuesta = await crear(token, {
      ...datosEvento(categoria),
      estado: ESTADOS_EVENTO.PUBLICADO,
      organizador: String(nuevoId()),
    });

    expect(respuesta.body.datos.evento.estado).toBe(ESTADOS_EVENTO.BORRADOR);
    expect(respuesta.body.datos.evento.organizador.id).toBe(String(usuario._id));
  });

  it('rechaza datos inválidos, fecha pasada y categoría inexistente sin crear nada', async () => {
    const { token } = await crearUsuario(ROLES.ORGANIZADOR);
    const categoria = await crearCategoria();

    const invalido = await crear(token, { ...datosEvento(categoria), nombre: 'A', capacidadMaxima: 0 });
    const pasada = await crear(token, datosEvento(categoria, { fecha: enDias(-1).toISOString() }));
    const sinCategoria = await crear(token, datosEvento({ _id: nuevoId() }));

    expect(invalido.status).toBe(400);
    expect(invalido.body.error.detalles.map((d) => d.campo)).toEqual(expect.arrayContaining(['nombre', 'capacidadMaxima']));
    expect(pasada.status).toBe(400);
    expect(pasada.body.error.detalles[0].campo).toBe('fecha');
    expect(sinCategoria.status).toBe(400);
    expect(sinCategoria.body.error.mensaje).toBe('La categoría no existe');
    expect(await Evento.countDocuments()).toBe(0);
  });

  it('rechaza sin sesión y a un asistente', async () => {
    const { token } = await crearUsuario(ROLES.ASISTENTE);
    const categoria = await crearCategoria();

    expect((await crear(null, datosEvento(categoria))).status).toBe(401);
    expect((await crear(token, datosEvento(categoria))).status).toBe(403);
    expect(await Evento.countDocuments()).toBe(0);
  });
});

describe('GET /api/events', () => {
  const listar = (consulta = '') => request(app).get(`/api/events${consulta}`);
  const nombres = (respuesta) => respuesta.body.datos.map((e) => e.nombre);

  it('muestra sin sesión solo los eventos publicados que aún no ocurrieron, por fecha', async () => {
    const { usuario } = await crearUsuario(ROLES.ORGANIZADOR);
    const categoria = await crearCategoria();
    const publicado = ESTADOS_EVENTO.PUBLICADO;
    await crearEventoEnBd(usuario, categoria, { nombre: 'Lejano', estado: publicado, fecha: enDias(20) });
    await crearEventoEnBd(usuario, categoria, { nombre: 'Cercano', estado: publicado, fecha: enDias(2) });
    await crearEventoEnBd(usuario, categoria, { nombre: 'Borrador' });
    await crearEventoEnBd(usuario, categoria, { nombre: 'Cancelado', estado: ESTADOS_EVENTO.CANCELADO });
    await crearEventoEnBd(usuario, categoria, { nombre: 'Pasado', estado: publicado, fecha: enDias(-3) });

    const respuesta = await listar();

    expect(respuesta.status).toBe(200);
    expect(nombres(respuesta)).toEqual(['Cercano', 'Lejano']);
    expect(respuesta.body.paginacion).toEqual({ pagina: 1, limite: 10, total: 2, totalPaginas: 1 });
  });

  it('filtra por categoría, ciudad, texto y rango de fechas', async () => {
    const { usuario } = await crearUsuario(ROLES.ORGANIZADOR);
    const musica = await crearCategoria('Música');
    const arte = await crearCategoria('Arte');
    const publicado = ESTADOS_EVENTO.PUBLICADO;
    await crearEventoEnBd(usuario, musica, { nombre: 'Rock en vivo', estado: publicado, fecha: enDias(5) });
    await crearEventoEnBd(usuario, arte, {
      nombre: 'Feria de arte',
      estado: publicado,
      fecha: enDias(15),
      ubicacion: { direccion: 'Plaza', ciudad: 'Cartago' },
    });

    expect(nombres(await listar(`?category=${arte._id}`))).toEqual(['Feria de arte']);
    expect(nombres(await listar('?city=carta'))).toEqual(['Feria de arte']);
    expect(nombres(await listar('?search=ROCK'))).toEqual(['Rock en vivo']);
    expect(nombres(await listar(`?from=${enDias(10).toISOString()}`))).toEqual(['Feria de arte']);
    expect(nombres(await listar(`?to=${enDias(10).toISOString()}`))).toEqual(['Rock en vivo']);
  });

  it('trata los caracteres especiales de la búsqueda como texto literal', async () => {
    const { usuario } = await crearUsuario(ROLES.ORGANIZADOR);
    const categoria = await crearCategoria();
    await crearEventoEnBd(usuario, categoria, { estado: ESTADOS_EVENTO.PUBLICADO });

    expect((await listar('?search=.*')).body.datos).toHaveLength(0);
  });

  it('ordena por precio y pagina', async () => {
    const { usuario } = await crearUsuario(ROLES.ORGANIZADOR);
    const categoria = await crearCategoria();
    const publicado = ESTADOS_EVENTO.PUBLICADO;
    await crearEventoEnBd(usuario, categoria, { nombre: 'Caro', estado: publicado, precio: 9000 });
    await crearEventoEnBd(usuario, categoria, { nombre: 'Gratis', estado: publicado, precio: 0 });
    await crearEventoEnBd(usuario, categoria, { nombre: 'Medio', estado: publicado, precio: 3000 });

    expect(nombres(await listar('?sort=price'))).toEqual(['Gratis', 'Medio', 'Caro']);
    expect(nombres(await listar('?sort=-price'))).toEqual(['Caro', 'Medio', 'Gratis']);

    const segunda = await listar('?sort=price&limit=2&page=2');
    expect(nombres(segunda)).toEqual(['Caro']);
    expect(segunda.body.paginacion).toEqual({ pagina: 2, limite: 2, total: 3, totalPaginas: 2 });
  });

  it('rechaza parámetros inválidos', async () => {
    expect((await listar('?sort=color')).status).toBe(400);
    expect((await listar('?category=abc')).status).toBe(400);
    expect((await listar('?from=ayer')).status).toBe(400);
    expect((await listar('?limit=500')).status).toBe(400);
    expect((await listar(`?from=${enDias(5).toISOString()}&to=${enDias(1).toISOString()}`)).status).toBe(400);
  });
});

describe('GET /api/events/mine', () => {
  const listarPropios = (token, consulta = '') => conSesion(request(app).get(`/api/events/mine${consulta}`), token);

  it('lista todos los eventos propios, de cualquier estado, y ninguno ajeno', async () => {
    const dueno = await crearUsuario(ROLES.ORGANIZADOR);
    const otro = await crearUsuario(ROLES.ORGANIZADOR);
    const categoria = await crearCategoria();
    await crearEventoEnBd(dueno.usuario, categoria, { nombre: 'Borrador propio' });
    await crearEventoEnBd(dueno.usuario, categoria, { nombre: 'Publicado propio', estado: ESTADOS_EVENTO.PUBLICADO });
    await crearEventoEnBd(otro.usuario, categoria, { nombre: 'Ajeno' });

    const todos = await listarPropios(dueno.token);
    const soloPublicados = await listarPropios(dueno.token, '?status=publicado');

    expect(todos.body.datos.map((e) => e.nombre).sort()).toEqual(['Borrador propio', 'Publicado propio']);
    expect(soloPublicados.body.datos.map((e) => e.nombre)).toEqual(['Publicado propio']);
  });

  it('exige sesión y rol de organizador o administrador', async () => {
    const asistente = await crearUsuario(ROLES.ASISTENTE);

    expect((await listarPropios(null)).status).toBe(401);
    expect((await listarPropios(asistente.token)).status).toBe(403);
  });
});

describe('GET /api/events/:id', () => {
  const obtener = (id, token) => conSesion(request(app).get(`/api/events/${id}`), token);

  it('muestra un evento publicado a cualquiera, con categoría y organizador', async () => {
    const { usuario } = await crearUsuario(ROLES.ORGANIZADOR);
    const categoria = await crearCategoria();
    const evento = await crearEventoEnBd(usuario, categoria, { estado: ESTADOS_EVENTO.PUBLICADO });

    const respuesta = await obtener(evento._id);

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.datos.evento).toMatchObject({
      id: String(evento._id),
      categoria: { nombre: 'Música' },
      organizador: { nombre: usuario.nombre },
    });
  });

  it('un borrador solo lo ven su organizador y el administrador', async () => {
    const dueno = await crearUsuario(ROLES.ORGANIZADOR);
    const otro = await crearUsuario(ROLES.ORGANIZADOR);
    const admin = await crearUsuario(ROLES.ADMINISTRADOR);
    const categoria = await crearCategoria();
    const borrador = await crearEventoEnBd(dueno.usuario, categoria);

    expect((await obtener(borrador._id, dueno.token)).status).toBe(200);
    expect((await obtener(borrador._id, admin.token)).status).toBe(200);
    expect((await obtener(borrador._id, otro.token)).status).toBe(404);
    expect((await obtener(borrador._id)).status).toBe(404);
  });

  it('responde 404 si no existe, 400 con un id inválido y 401 con un token inválido', async () => {
    expect((await obtener(nuevoId())).status).toBe(404);
    expect((await obtener('abc')).status).toBe(400);
    expect((await obtener(nuevoId(), 'token.invalido.x')).status).toBe(401);
  });
});

describe('PATCH /api/events/:id', () => {
  const editar = (token, id, cuerpo) => conSesion(request(app).patch(`/api/events/${id}`), token).send(cuerpo);

  it('el organizador edita su evento y no puede cambiar el estado ni el organizador', async () => {
    const { usuario, token } = await crearUsuario(ROLES.ORGANIZADOR);
    const categoria = await crearCategoria();
    const evento = await crearEventoEnBd(usuario, categoria);

    const respuesta = await editar(token, evento._id, {
      nombre: 'Nuevo nombre',
      precio: 0,
      estado: ESTADOS_EVENTO.PUBLICADO,
      organizador: String(nuevoId()),
    });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.datos.evento).toMatchObject({ nombre: 'Nuevo nombre', precio: 0, estado: ESTADOS_EVENTO.BORRADOR });
    expect((await Evento.findById(evento._id)).organizador).toEqual(usuario._id);
  });

  it('solo edita el dueño o el administrador', async () => {
    const dueno = await crearUsuario(ROLES.ORGANIZADOR);
    const otro = await crearUsuario(ROLES.ORGANIZADOR);
    const admin = await crearUsuario(ROLES.ADMINISTRADOR);
    const categoria = await crearCategoria();
    const evento = await crearEventoEnBd(dueno.usuario, categoria);

    expect((await editar(otro.token, evento._id, { nombre: 'Ajeno' })).status).toBe(403);
    expect((await editar(admin.token, evento._id, { nombre: 'Del admin' })).status).toBe(200);
    expect((await Evento.findById(evento._id)).nombre).toBe('Del admin');
  });

  it('subir la capacidad suma los espacios nuevos a los disponibles', async () => {
    const { usuario, token } = await crearUsuario(ROLES.ORGANIZADOR);
    const categoria = await crearCategoria();
    const evento = await crearEventoEnBd(usuario, categoria, { capacidadMaxima: 100, espaciosDisponibles: 40 });

    const respuesta = await editar(token, evento._id, { capacidadMaxima: 150 });

    expect(respuesta.body.datos.evento).toMatchObject({ capacidadMaxima: 150, espaciosDisponibles: 90 });
  });

  it('bajar la capacidad no puede quedar por debajo de las reservaciones confirmadas', async () => {
    const { usuario, token } = await crearUsuario(ROLES.ORGANIZADOR);
    const categoria = await crearCategoria();
    const evento = await crearEventoEnBd(usuario, categoria, { capacidadMaxima: 100, espaciosDisponibles: 40 });

    const rechazada = await editar(token, evento._id, { capacidadMaxima: 50 });
    const aceptada = await editar(token, evento._id, { capacidadMaxima: 60 });

    expect(rechazada.status).toBe(409);
    expect(rechazada.body.error.mensaje).toBe('La capacidad no puede ser menor a las 60 reservaciones confirmadas');
    expect(aceptada.body.datos.evento).toMatchObject({ capacidadMaxima: 60, espaciosDisponibles: 0 });
  });

  it('no permite editar un evento cancelado', async () => {
    const { usuario, token } = await crearUsuario(ROLES.ORGANIZADOR);
    const categoria = await crearCategoria();
    const evento = await crearEventoEnBd(usuario, categoria, { estado: ESTADOS_EVENTO.CANCELADO });

    const respuesta = await editar(token, evento._id, { nombre: 'Otro nombre' });

    expect(respuesta.status).toBe(409);
    expect((await Evento.findById(evento._id)).nombre).toBe('Concierto de verano');
  });

  it('valida el cuerpo, la categoría y el identificador', async () => {
    const { usuario, token } = await crearUsuario(ROLES.ORGANIZADOR);
    const categoria = await crearCategoria();
    const evento = await crearEventoEnBd(usuario, categoria);

    expect((await editar(token, evento._id, {})).status).toBe(400);
    expect((await editar(token, evento._id, { fecha: enDias(-1).toISOString() })).status).toBe(400);
    expect((await editar(token, evento._id, { categoria: String(nuevoId()) })).status).toBe(400);
    expect((await editar(token, 'abc', { nombre: 'Otro nombre' })).status).toBe(400);
    expect((await editar(token, nuevoId(), { nombre: 'Otro nombre' })).status).toBe(404);
  });

  it('rechaza sin sesión y a un asistente', async () => {
    const { token } = await crearUsuario(ROLES.ASISTENTE);

    expect((await editar(null, nuevoId(), { nombre: 'Otro nombre' })).status).toBe(401);
    expect((await editar(token, nuevoId(), { nombre: 'Otro nombre' })).status).toBe(403);
  });
});

describe('POST /api/events/:id/publish', () => {
  const publicar = (token, id) => conSesion(request(app).post(`/api/events/${id}/publish`), token);

  it('publica un borrador y desde ese momento aparece en el listado público', async () => {
    const { usuario, token } = await crearUsuario(ROLES.ORGANIZADOR);
    const categoria = await crearCategoria();
    const evento = await crearEventoEnBd(usuario, categoria);

    const respuesta = await publicar(token, evento._id);

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.datos.evento.estado).toBe(ESTADOS_EVENTO.PUBLICADO);
    expect((await request(app).get('/api/events')).body.datos).toHaveLength(1);
  });

  it('solo publica el dueño o el administrador', async () => {
    const dueno = await crearUsuario(ROLES.ORGANIZADOR);
    const otro = await crearUsuario(ROLES.ORGANIZADOR);
    const categoria = await crearCategoria();
    const evento = await crearEventoEnBd(dueno.usuario, categoria);

    expect((await publicar(otro.token, evento._id)).status).toBe(403);
    expect((await Evento.findById(evento._id)).estado).toBe(ESTADOS_EVENTO.BORRADOR);
  });

  it('rechaza publicar un evento que ya no es borrador o cuya fecha ya pasó', async () => {
    const { usuario, token } = await crearUsuario(ROLES.ORGANIZADOR);
    const categoria = await crearCategoria();
    const yaPublicado = await crearEventoEnBd(usuario, categoria, { estado: ESTADOS_EVENTO.PUBLICADO });
    const vencido = await crearEventoEnBd(usuario, categoria, { fecha: enDias(-1) });

    expect((await publicar(token, yaPublicado._id)).status).toBe(409);
    const respuestaVencido = await publicar(token, vencido._id);
    expect(respuestaVencido.status).toBe(409);
    expect(respuestaVencido.body.error.mensaje).toBe('No se puede publicar un evento cuya fecha ya pasó');
  });

  it('con dos peticiones simultáneas solo una publica', async () => {
    const { usuario, token } = await crearUsuario(ROLES.ORGANIZADOR);
    const categoria = await crearCategoria();
    const evento = await crearEventoEnBd(usuario, categoria);

    const respuestas = await Promise.all([publicar(token, evento._id), publicar(token, evento._id)]);

    expect(respuestas.map((r) => r.status).sort()).toEqual([200, 409]);
  });
});

describe('POST /api/events/:id/cancel', () => {
  const cancelar = (token, id) => conSesion(request(app).post(`/api/events/${id}/cancel`), token);

  it('cancela un evento publicado y deja de aparecer en el listado público', async () => {
    const { usuario, token } = await crearUsuario(ROLES.ORGANIZADOR);
    const categoria = await crearCategoria();
    const evento = await crearEventoEnBd(usuario, categoria, { estado: ESTADOS_EVENTO.PUBLICADO });

    const respuesta = await cancelar(token, evento._id);

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.datos.evento.estado).toBe(ESTADOS_EVENTO.CANCELADO);
    expect((await request(app).get('/api/events')).body.datos).toHaveLength(0);
  });

  it('el administrador cancela cualquier evento y un organizador ajeno no', async () => {
    const dueno = await crearUsuario(ROLES.ORGANIZADOR);
    const otro = await crearUsuario(ROLES.ORGANIZADOR);
    const admin = await crearUsuario(ROLES.ADMINISTRADOR);
    const categoria = await crearCategoria();
    const evento = await crearEventoEnBd(dueno.usuario, categoria);

    expect((await cancelar(otro.token, evento._id)).status).toBe(403);
    expect((await cancelar(admin.token, evento._id)).status).toBe(200);
  });

  it('rechaza cancelar un evento ya cancelado o finalizado', async () => {
    const { usuario, token } = await crearUsuario(ROLES.ORGANIZADOR);
    const categoria = await crearCategoria();
    const cancelado = await crearEventoEnBd(usuario, categoria, { estado: ESTADOS_EVENTO.CANCELADO });
    const finalizado = await crearEventoEnBd(usuario, categoria, { estado: ESTADOS_EVENTO.FINALIZADO });

    expect((await cancelar(token, cancelado._id)).status).toBe(409);
    expect((await cancelar(token, finalizado._id)).status).toBe(409);
  });

  it('responde 404 si no existe y 401 sin sesión', async () => {
    const { token } = await crearUsuario(ROLES.ORGANIZADOR);

    expect((await cancelar(token, nuevoId())).status).toBe(404);
    expect((await cancelar(null, nuevoId())).status).toBe(401);
  });
});
