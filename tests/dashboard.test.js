process.env.NODE_ENV = 'test';
process.env.JWT_SECRETO = 'secreto-de-pruebas-con-largo-suficiente';

const mongoose = require('mongoose');
const request = require('supertest');
const { crearApp } = require('../src/app');
const Usuario = require('../src/models/usuario.model');
const Categoria = require('../src/models/categoria.model');
const Evento = require('../src/models/evento.model');
const Reservacion = require('../src/models/reservacion.model');
const { ROLES, ESTADOS_EVENTO, ESTADOS_RESERVACION } = require('../src/utils/constantes');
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
const fechaLocal = (fecha) => fecha.toLocaleDateString('en-CA', { timeZone: 'America/Costa_Rica' });

const crearUsuario = async (rol = ROLES.ASISTENTE, nombre = 'Ana Pérez') => {
  const usuario = await Usuario.create({
    nombre,
    email: `u${nuevoId()}@correo.com`,
    contrasenaHash: 'hash-de-prueba',
    rol,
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
const obtenerDashboard = (token) => conSesion(request(app).get('/api/dashboard/organizer'), token);

beforeAll(iniciarBaseDatosEnMemoria, 120000);
beforeEach(async () => {
  categoria = await Categoria.create({ nombre: 'Música' });
});
afterEach(limpiarColecciones);
afterAll(detenerBaseDatosEnMemoria);

describe('GET /api/dashboard/organizer', () => {
  it('sin eventos devuelve todo en cero', async () => {
    const { token } = await crearUsuario(ROLES.ORGANIZADOR);

    const respuesta = await obtenerDashboard(token);

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.datos).toEqual({
      resumen: {
        eventosCreados: 0,
        eventosActivos: 0,
        eventosPorEstado: { borrador: 0, publicado: 0, cancelado: 0, finalizado: 0 },
        reservaciones: { confirmadas: 0, canceladas: 0 },
        ocupacion: { capacidadTotal: 0, espaciosDisponibles: 0, espaciosOcupados: 0, porcentaje: 0 },
      },
      eventosProximos: [],
      reservacionesPorDia: [],
    });
  });

  it('calcula los eventos y la ocupación a partir de los eventos del organizador', async () => {
    const { usuario, token } = await crearUsuario(ROLES.ORGANIZADOR);
    await crearEvento(usuario, { nombre: 'Lejano', fecha: enDias(20), capacidadMaxima: 50 });
    await crearEvento(usuario, { nombre: 'Cercano', fecha: enDias(2), capacidadMaxima: 100, espaciosDisponibles: 60 });
    await crearEvento(usuario, { nombre: 'Pasado', fecha: enDias(-3), capacidadMaxima: 500, espaciosDisponibles: 0 });
    await crearEvento(usuario, { nombre: 'Borrador', estado: ESTADOS_EVENTO.BORRADOR });
    await crearEvento(usuario, { nombre: 'Cancelado', estado: ESTADOS_EVENTO.CANCELADO });

    const { resumen, eventosProximos } = (await obtenerDashboard(token)).body.datos;

    expect(resumen.eventosCreados).toBe(5);
    expect(resumen.eventosActivos).toBe(2);
    expect(resumen.eventosPorEstado).toEqual({ borrador: 1, publicado: 3, cancelado: 1, finalizado: 0 });
    expect(resumen.ocupacion).toEqual({ capacidadTotal: 150, espaciosDisponibles: 110, espaciosOcupados: 40, porcentaje: 26.7 });
    expect(eventosProximos.map((evento) => evento.nombre)).toEqual(['Cercano', 'Lejano']);
    expect(eventosProximos[0]).toMatchObject({
      capacidadMaxima: 100,
      espaciosDisponibles: 60,
      reservaciones: 40,
      porcentajeOcupacion: 40,
    });
  });

  it('muestra como máximo los 5 eventos más próximos', async () => {
    const { usuario, token } = await crearUsuario(ROLES.ORGANIZADOR);
    for (let dia = 1; dia <= 7; dia += 1) await crearEvento(usuario, { nombre: `Evento ${dia}`, fecha: enDias(dia) });

    const { eventosProximos, resumen } = (await obtenerDashboard(token)).body.datos;

    expect(eventosProximos.map((evento) => evento.nombre)).toEqual(['Evento 1', 'Evento 2', 'Evento 3', 'Evento 4', 'Evento 5']);
    expect(resumen.eventosActivos).toBe(7);
  });

  it('cuenta las reservaciones por estado y por día de los últimos 30 días, solo de sus eventos', async () => {
    const { usuario, token } = await crearUsuario(ROLES.ORGANIZADOR);
    const otro = await crearUsuario(ROLES.ORGANIZADOR);
    const propio = await crearEvento(usuario);
    const ajeno = await crearEvento(otro.usuario);
    const asistentes = await Promise.all([1, 2, 3, 4, 5].map(() => crearUsuario()));
    const hace = (dias) => ({ createdAt: new Date(Date.now() - dias * DIA) });

    await reservar(propio, asistentes[0].usuario);
    await reservar(propio, asistentes[1].usuario, hace(2));
    await reservar(propio, asistentes[2].usuario, { ...hace(40), estado: ESTADOS_RESERVACION.CANCELADA });
    await reservar(ajeno, asistentes[3].usuario);

    const { resumen, reservacionesPorDia } = (await obtenerDashboard(token)).body.datos;

    expect(resumen.reservaciones).toEqual({ confirmadas: 2, canceladas: 1 });
    expect(reservacionesPorDia).toEqual([
      { fecha: fechaLocal(new Date(Date.now() - 2 * DIA)), total: 1 },
      { fecha: fechaLocal(new Date()), total: 1 },
    ]);
  });

  it('el administrador ve solo los eventos que él mismo creó', async () => {
    const admin = await crearUsuario(ROLES.ADMINISTRADOR);
    const organizador = await crearUsuario(ROLES.ORGANIZADOR);
    await crearEvento(organizador.usuario);
    await crearEvento(admin.usuario);

    expect((await obtenerDashboard(admin.token)).body.datos.resumen.eventosCreados).toBe(1);
  });

  it('exige sesión y rol de organizador o administrador', async () => {
    const asistente = await crearUsuario();

    expect((await obtenerDashboard(null)).status).toBe(401);
    expect((await obtenerDashboard(asistente.token)).status).toBe(403);
  });
});

describe('GET /api/events/:id/reservations', () => {
  const listar = (token, id, consulta = '') => conSesion(request(app).get(`/api/events/${id}/reservations${consulta}`), token);

  it('el organizador ve quién reservó su evento, del más reciente al más antiguo, con paginación', async () => {
    const organizador = await crearUsuario(ROLES.ORGANIZADOR);
    const evento = await crearEvento(organizador.usuario);
    const ana = await crearUsuario(ROLES.ASISTENTE, 'Ana');
    const luis = await crearUsuario(ROLES.ASISTENTE, 'Luis');
    await reservar(evento, ana.usuario, { createdAt: new Date(Date.now() - DIA) });
    await reservar(evento, luis.usuario);

    const respuesta = await listar(organizador.token, evento._id);
    const segunda = await listar(organizador.token, evento._id, '?limit=1&page=2');

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.datos.map((r) => r.asistente.nombre)).toEqual(['Luis', 'Ana']);
    expect(respuesta.body.datos[0]).toMatchObject({
      estado: ESTADOS_RESERVACION.CONFIRMADA,
      asistente: { email: luis.usuario.email },
    });
    expect(segunda.body.datos.map((r) => r.asistente.nombre)).toEqual(['Ana']);
    expect(segunda.body.paginacion).toMatchObject({ total: 2, totalPaginas: 2 });
  });

  it('filtra por estado e incluye las canceladas', async () => {
    const organizador = await crearUsuario(ROLES.ORGANIZADOR);
    const evento = await crearEvento(organizador.usuario);
    const ana = await crearUsuario();
    const luis = await crearUsuario();
    await reservar(evento, ana.usuario, { estado: ESTADOS_RESERVACION.CANCELADA });
    await reservar(evento, luis.usuario);

    expect((await listar(organizador.token, evento._id)).body.datos).toHaveLength(2);
    expect((await listar(organizador.token, evento._id, '?status=cancelada')).body.datos).toHaveLength(1);
    expect((await listar(organizador.token, evento._id, '?status=otra')).status).toBe(400);
  });

  it('el administrador ve las de cualquier evento y otro organizador no', async () => {
    const organizador = await crearUsuario(ROLES.ORGANIZADOR);
    const ajeno = await crearUsuario(ROLES.ORGANIZADOR);
    const admin = await crearUsuario(ROLES.ADMINISTRADOR);
    const evento = await crearEvento(organizador.usuario);

    expect((await listar(admin.token, evento._id)).status).toBe(200);
    expect((await listar(ajeno.token, evento._id)).status).toBe(403);
  });

  it('exige sesión, rol de gestor, id válido y evento existente', async () => {
    const organizador = await crearUsuario(ROLES.ORGANIZADOR);
    const asistente = await crearUsuario();
    const evento = await crearEvento(organizador.usuario);

    expect((await listar(null, evento._id)).status).toBe(401);
    expect((await listar(asistente.token, evento._id)).status).toBe(403);
    expect((await listar(organizador.token, 'abc')).status).toBe(400);
    expect((await listar(organizador.token, nuevoId())).status).toBe(404);
  });
});
