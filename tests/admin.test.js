process.env.NODE_ENV = 'test';
process.env.JWT_SECRETO = 'secreto-de-pruebas-con-largo-suficiente';

const mongoose = require('mongoose');
const request = require('supertest');
const { crearApp } = require('../src/app');
const Usuario = require('../src/models/usuario.model');
const Categoria = require('../src/models/categoria.model');
const Evento = require('../src/models/evento.model');
const Reservacion = require('../src/models/reservacion.model');
const Entrada = require('../src/models/entrada.model');
const Comentario = require('../src/models/comentario.model');
const { ROLES, ESTADOS_EVENTO, ESTADOS_RESERVACION, ESTADOS_ENTRADA, ESTADOS_USUARIO } = require('../src/utils/constantes');
const { firmarTokenAcceso } = require('../src/utils/tokens');
const {
  iniciarBaseDatosEnMemoria,
  limpiarColecciones,
  detenerBaseDatosEnMemoria,
} = require('./ayudantes/baseDatosEnMemoria');

const app = crearApp();

const DIA = 24 * 60 * 60 * 1000;
const enDias = (dias) => new Date(Date.now() + dias * DIA);
const nuevoId = () => new mongoose.Types.ObjectId();

const crearUsuario = async (rol = ROLES.ASISTENTE, extra = {}) => {
  const usuario = await Usuario.create({
    nombre: 'Ana Pérez',
    email: `u${nuevoId()}@correo.com`,
    contrasenaHash: 'hash-de-prueba',
    rol,
    ...extra,
  });
  return { usuario, token: firmarTokenAcceso(usuario) };
};

let categoria;
const crearEvento = (organizador, extra = {}) =>
  Evento.create({
    nombre: 'Concierto',
    descripcion: 'Un concierto al aire libre para toda la familia',
    categoria: categoria._id,
    ubicacion: { direccion: 'Parque central', ciudad: 'San José' },
    fecha: enDias(10),
    capacidadMaxima: 100,
    estado: ESTADOS_EVENTO.PUBLICADO,
    organizador: organizador._id,
    ...extra,
  });

const reservar = (evento, usuario, extra = {}) => Reservacion.create({ evento: evento._id, usuario: usuario._id, ...extra });

const conSesion = (peticion, token) => (token ? peticion.set('Authorization', `Bearer ${token}`) : peticion);
const consultar = (ruta, token) => conSesion(request(app).get(ruta), token);

beforeAll(iniciarBaseDatosEnMemoria, 120000);
beforeEach(async () => {
  categoria = await Categoria.create({ nombre: 'Música' });
});
afterEach(limpiarColecciones);
afterAll(detenerBaseDatosEnMemoria);

describe('GET /api/dashboard/admin', () => {
  it('con el sistema vacío devuelve todo en cero', async () => {
    const admin = await crearUsuario(ROLES.ADMINISTRADOR);

    const { resumen, eventosMasReservados, reservacionesPorDia } = (await consultar('/api/dashboard/admin', admin.token)).body.datos;

    expect(resumen.usuarios).toEqual({
      total: 1,
      porRol: { administrador: 1, organizador: 0, asistente: 0 },
      porEstado: { activo: 1, suspendido: 0 },
    });
    expect(resumen.eventos).toMatchObject({ total: 0, activos: 0 });
    expect(resumen.eventos.ocupacion.porcentaje).toBe(0);
    expect(resumen.reservaciones).toEqual({ total: 0, confirmadas: 0, canceladas: 0 });
    expect(resumen.comentarios).toEqual({ total: 0, promedioCalificacion: null });
    expect([eventosMasReservados, reservacionesPorDia]).toEqual([[], []]);
  });

  it('reúne las estadísticas generales de todo el sistema', async () => {
    const admin = await crearUsuario(ROLES.ADMINISTRADOR);
    const organizador = await crearUsuario(ROLES.ORGANIZADOR);
    const ana = await crearUsuario();
    const luis = await crearUsuario();
    await crearUsuario(ROLES.ASISTENTE, { estado: ESTADOS_USUARIO.SUSPENDIDO });
    await Categoria.create({ nombre: 'Arte' });

    const activo = await crearEvento(organizador.usuario, { nombre: 'Activo', espaciosDisponibles: 60 });
    const pasado = await crearEvento(organizador.usuario, { fecha: enDias(-5), capacidadMaxima: 20 });
    await crearEvento(organizador.usuario, { estado: ESTADOS_EVENTO.BORRADOR });
    await crearEvento(organizador.usuario, { estado: ESTADOS_EVENTO.CANCELADO });

    const reservaAna = await reservar(activo, ana.usuario);
    const reservaLuis = await reservar(activo, luis.usuario);
    const cancelada = await reservar(pasado, ana.usuario, { estado: ESTADOS_RESERVACION.CANCELADA });
    const entrada = (reserva, evento, usuario, estado) =>
      Entrada.create({ reservacion: reserva._id, evento: evento._id, usuario: usuario._id, estado });
    await entrada(reservaAna, activo, ana.usuario, ESTADOS_ENTRADA.VALIDA);
    await entrada(reservaLuis, activo, luis.usuario, ESTADOS_ENTRADA.USADA);
    await entrada(cancelada, pasado, ana.usuario, ESTADOS_ENTRADA.ANULADA);
    await Comentario.create({ evento: pasado._id, usuario: ana.usuario._id, calificacion: 5 });
    await Comentario.create({ evento: pasado._id, usuario: luis.usuario._id, calificacion: 4 });

    const { resumen, eventosMasReservados, reservacionesPorDia } = (await consultar('/api/dashboard/admin', admin.token)).body.datos;

    expect(resumen.usuarios).toEqual({
      total: 5,
      porRol: { administrador: 1, organizador: 1, asistente: 3 },
      porEstado: { activo: 4, suspendido: 1 },
    });
    expect(resumen.eventos).toEqual({
      total: 4,
      activos: 1,
      porEstado: { borrador: 1, publicado: 2, cancelado: 1, finalizado: 0 },
      ocupacion: { capacidadTotal: 100, espaciosDisponibles: 60, espaciosOcupados: 40, porcentaje: 40 },
    });
    expect(resumen.reservaciones).toEqual({ total: 3, confirmadas: 2, canceladas: 1 });
    expect(resumen.entradas).toEqual({ valida: 1, usada: 1, anulada: 1 });
    expect(resumen.comentarios).toEqual({ total: 2, promedioCalificacion: 4.5 });
    expect(resumen.categorias).toBe(2);
    expect(eventosMasReservados).toEqual([expect.objectContaining({ nombre: 'Activo', reservaciones: 2 })]);
    expect(reservacionesPorDia).toEqual([expect.objectContaining({ total: 3 })]);
  });

  it('solo lo ve el administrador', async () => {
    const organizador = await crearUsuario(ROLES.ORGANIZADOR);

    expect((await consultar('/api/dashboard/admin', null)).status).toBe(401);
    expect((await consultar('/api/dashboard/admin', organizador.token)).status).toBe(403);
  });
});

describe('GET /api/admin/events', () => {
  it('lista eventos de cualquier estado y fecha, del más reciente al más antiguo', async () => {
    const admin = await crearUsuario(ROLES.ADMINISTRADOR);
    const organizador = await crearUsuario(ROLES.ORGANIZADOR);
    await crearEvento(organizador.usuario, { nombre: 'Borrador', estado: ESTADOS_EVENTO.BORRADOR, fecha: enDias(1) });
    await crearEvento(organizador.usuario, { nombre: 'Pasado', fecha: enDias(-9) });
    await crearEvento(organizador.usuario, { nombre: 'Cancelado', estado: ESTADOS_EVENTO.CANCELADO, fecha: enDias(5) });

    const respuesta = await consultar('/api/admin/events', admin.token);

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.datos.map((e) => e.nombre)).toEqual(['Cancelado', 'Borrador', 'Pasado']);
    expect(respuesta.body.paginacion.total).toBe(3);
  });

  it('filtra por estado, organizador y texto, y pagina', async () => {
    const admin = await crearUsuario(ROLES.ADMINISTRADOR);
    const ana = await crearUsuario(ROLES.ORGANIZADOR);
    const luis = await crearUsuario(ROLES.ORGANIZADOR);
    await crearEvento(ana.usuario, { nombre: 'Rock', estado: ESTADOS_EVENTO.BORRADOR });
    await crearEvento(ana.usuario, { nombre: 'Jazz' });
    await crearEvento(luis.usuario, { nombre: 'Folclor' });
    const nombres = async (consulta) => (await consultar(`/api/admin/events${consulta}`, admin.token)).body.datos.map((e) => e.nombre).sort();

    expect(await nombres('?status=borrador')).toEqual(['Rock']);
    expect(await nombres(`?organizer=${ana.usuario._id}`)).toEqual(['Jazz', 'Rock']);
    expect(await nombres('?search=folc')).toEqual(['Folclor']);
    expect(await nombres('?limit=2')).toHaveLength(2);
  });

  it('rechaza parámetros inválidos y a quien no es administrador', async () => {
    const admin = await crearUsuario(ROLES.ADMINISTRADOR);
    const organizador = await crearUsuario(ROLES.ORGANIZADOR);

    expect((await consultar('/api/admin/events?status=otro', admin.token)).status).toBe(400);
    expect((await consultar('/api/admin/events?organizer=abc', admin.token)).status).toBe(400);
    expect((await consultar('/api/admin/events', null)).status).toBe(401);
    expect((await consultar('/api/admin/events', organizador.token)).status).toBe(403);
  });
});

describe('GET /api/admin/reservations', () => {
  it('lista todas las reservaciones con evento y asistente, y filtra por estado, evento y usuario', async () => {
    const admin = await crearUsuario(ROLES.ADMINISTRADOR);
    const organizador = await crearUsuario(ROLES.ORGANIZADOR);
    const ana = await crearUsuario(ROLES.ASISTENTE, { nombre: 'Ana' });
    const luis = await crearUsuario(ROLES.ASISTENTE, { nombre: 'Luis' });
    const primero = await crearEvento(organizador.usuario, { nombre: 'Primero' });
    const segundo = await crearEvento(organizador.usuario, { nombre: 'Segundo' });
    await reservar(primero, ana.usuario, { estado: ESTADOS_RESERVACION.CANCELADA });
    await reservar(primero, luis.usuario);
    await reservar(segundo, ana.usuario);
    const consulta = async (parametros) => (await consultar(`/api/admin/reservations${parametros}`, admin.token)).body;

    const todas = await consulta('');

    expect(todas.paginacion.total).toBe(3);
    expect(todas.datos[0]).toMatchObject({ evento: { nombre: 'Segundo' }, asistente: { nombre: 'Ana' } });
    expect((await consulta('?status=cancelada')).datos).toHaveLength(1);
    expect((await consulta(`?event=${primero._id}`)).datos).toHaveLength(2);
    expect((await consulta(`?user=${ana.usuario._id}`)).datos).toHaveLength(2);
    expect((await consulta(`?event=${primero._id}&user=${luis.usuario._id}&limit=1`)).datos).toHaveLength(1);
  });

  it('rechaza parámetros inválidos y a quien no es administrador', async () => {
    const admin = await crearUsuario(ROLES.ADMINISTRADOR);
    const asistente = await crearUsuario();

    expect((await consultar('/api/admin/reservations?event=abc', admin.token)).status).toBe(400);
    expect((await consultar('/api/admin/reservations', asistente.token)).status).toBe(403);
  });
});

describe('GET /api/admin/comments', () => {
  it('lista los comentarios con su evento y filtra por evento para moderarlos', async () => {
    const admin = await crearUsuario(ROLES.ADMINISTRADOR);
    const organizador = await crearUsuario(ROLES.ORGANIZADOR);
    const ana = await crearUsuario(ROLES.ASISTENTE, { nombre: 'Ana' });
    const primero = await crearEvento(organizador.usuario, { nombre: 'Primero' });
    const segundo = await crearEvento(organizador.usuario, { nombre: 'Segundo' });
    await Comentario.create({ evento: primero._id, usuario: ana.usuario._id, calificacion: 5, texto: 'Excelente' });
    await Comentario.create({ evento: segundo._id, usuario: ana.usuario._id, calificacion: 2 });

    const todos = await consultar('/api/admin/comments', admin.token);
    const deUno = await consultar(`/api/admin/comments?event=${primero._id}`, admin.token);

    expect(todos.body.datos).toHaveLength(2);
    expect(todos.body.datos[0]).toMatchObject({ evento: { nombre: 'Segundo' }, autor: { nombre: 'Ana' } });
    expect(deUno.body.datos.map((c) => c.texto)).toEqual(['Excelente']);
    expect(deUno.body.paginacion.total).toBe(1);
  });

  it('rechaza parámetros inválidos y a quien no es administrador', async () => {
    const admin = await crearUsuario(ROLES.ADMINISTRADOR);
    const organizador = await crearUsuario(ROLES.ORGANIZADOR);

    expect((await consultar('/api/admin/comments?user=abc', admin.token)).status).toBe(400);
    expect((await consultar('/api/admin/comments', organizador.token)).status).toBe(403);
  });
});
