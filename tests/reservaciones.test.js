process.env.NODE_ENV = 'test';
process.env.JWT_SECRETO = 'secreto-de-pruebas-con-largo-suficiente';

jest.mock('../src/config/proveedorCorreo', () => ({ enviarCorreo: jest.fn().mockResolvedValue() }));

const mongoose = require('mongoose');
const request = require('supertest');
const { crearApp } = require('../src/app');
const proveedorCorreo = require('../src/config/proveedorCorreo');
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

const HORA = 60 * 60 * 1000;
const enHoras = (horas) => new Date(Date.now() + horas * HORA);
const nuevoId = () => new mongoose.Types.ObjectId();

const crearUsuario = async (rol = ROLES.ASISTENTE) => {
  const usuario = await Usuario.create({
    nombre: 'Ana Pérez',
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
    fecha: enHoras(72),
    capacidadMaxima: 10,
    estado: ESTADOS_EVENTO.PUBLICADO,
    organizador: nuevoId(),
    ...extra,
  });
};

const conSesion = (peticion, token) => (token ? peticion.set('Authorization', `Bearer ${token}`) : peticion);
const reservar = (token, evento) =>
  conSesion(request(app).post('/api/reservations'), token).send({ evento: String(evento?._id ?? evento) });
const cancelar = (token, id) => conSesion(request(app).post(`/api/reservations/${id}/cancel`), token);
const espaciosDe = async (evento) => (await Evento.findById(evento._id)).espaciosDisponibles;

beforeAll(iniciarBaseDatosEnMemoria, 120000);
beforeEach(() => proveedorCorreo.enviarCorreo.mockClear().mockResolvedValue());
afterEach(limpiarColecciones);
afterAll(detenerBaseDatosEnMemoria);

describe('POST /api/reservations', () => {
  it('reserva un espacio y lo descuenta del evento', async () => {
    const { token } = await crearUsuario();
    const evento = await crearEvento();

    const respuesta = await reservar(token, evento);

    expect(respuesta.status).toBe(201);
    expect(respuesta.body.datos.reservacion).toMatchObject({
      estado: ESTADOS_RESERVACION.CONFIRMADA,
      evento: { id: String(evento._id), nombre: 'Concierto de verano', estado: ESTADOS_EVENTO.PUBLICADO },
    });
    expect(await espaciosDe(evento)).toBe(9);
  });

  it('con N peticiones simultáneas por el último espacio solo una tiene éxito', async () => {
    const evento = await crearEvento({ capacidadMaxima: 1 });
    const sesiones = await Promise.all(Array.from({ length: 10 }, () => crearUsuario()));

    const respuestas = await Promise.all(sesiones.map(({ token }) => reservar(token, evento)));

    const estados = respuestas.map((r) => r.status);
    expect(estados.filter((estado) => estado === 201)).toHaveLength(1);
    expect(estados.filter((estado) => estado === 409)).toHaveLength(9);
    expect(await espaciosDe(evento)).toBe(0);
    expect(await Reservacion.countDocuments({ evento: evento._id })).toBe(1);
  });

  it('nunca confirma más reservaciones que la capacidad', async () => {
    const evento = await crearEvento({ capacidadMaxima: 3 });
    const sesiones = await Promise.all(Array.from({ length: 12 }, () => crearUsuario()));

    const respuestas = await Promise.all(sesiones.map(({ token }) => reservar(token, evento)));

    expect(respuestas.filter((r) => r.status === 201)).toHaveLength(3);
    expect(await espaciosDe(evento)).toBe(0);
  });

  it('rechaza una segunda reservación del mismo usuario y no consume otro espacio', async () => {
    const { token } = await crearUsuario();
    const evento = await crearEvento();

    const respuestas = await Promise.all([reservar(token, evento), reservar(token, evento)]);

    expect(respuestas.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(respuestas.find((r) => r.status === 409).body.error.mensaje).toBe(
      'Ya tienes una reservación confirmada para este evento'
    );
    expect(await espaciosDe(evento)).toBe(9);
    expect(await Reservacion.countDocuments()).toBe(1);
  });

  it('explica por qué no se puede reservar', async () => {
    const { token } = await crearUsuario();
    const agotado = await crearEvento({ capacidadMaxima: 1, espaciosDisponibles: 0 });
    const cancelado = await crearEvento({ estado: ESTADOS_EVENTO.CANCELADO });
    const finalizado = await crearEvento({ estado: ESTADOS_EVENTO.FINALIZADO });
    const pasado = await crearEvento({ fecha: enHoras(-5) });
    const borrador = await crearEvento({ estado: ESTADOS_EVENTO.BORRADOR });

    const mensaje = async (evento) => (await reservar(token, evento)).body.error.mensaje;

    expect(await mensaje(agotado)).toBe('No quedan espacios disponibles');
    expect(await mensaje(cancelado)).toBe('El evento no está disponible para reservar');
    expect(await mensaje(finalizado)).toBe('El evento no está disponible para reservar');
    expect(await mensaje(pasado)).toBe('El evento ya ocurrió');
    expect(await mensaje(borrador)).toBe('El evento no existe');
    expect(await mensaje(nuevoId())).toBe('El evento no existe');
    expect(await Reservacion.countDocuments()).toBe(0);
  });

  it('valida el cuerpo y exige sesión', async () => {
    const { token } = await crearUsuario();

    expect((await reservar(token, 'abc')).status).toBe(400);
    expect((await reservar(null, nuevoId())).status).toBe(401);
  });

  it('permite volver a reservar después de cancelar', async () => {
    const { token } = await crearUsuario();
    const evento = await crearEvento();
    const primera = await reservar(token, evento);
    await cancelar(token, primera.body.datos.reservacion.id);

    const segunda = await reservar(token, evento);

    expect(segunda.status).toBe(201);
    expect(await espaciosDe(evento)).toBe(9);
  });
});

describe('POST /api/reservations/:id/cancel', () => {
  it('cancela, devuelve el espacio y avisa por correo', async () => {
    const { usuario, token } = await crearUsuario();
    const evento = await crearEvento();
    const creada = await reservar(token, evento);
    proveedorCorreo.enviarCorreo.mockClear();

    const respuesta = await cancelar(token, creada.body.datos.reservacion.id);

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.datos.reservacion.estado).toBe(ESTADOS_RESERVACION.CANCELADA);
    expect(respuesta.body.datos.reservacion.canceladaEn).toBeDefined();
    expect(await espaciosDe(evento)).toBe(10);
    expect(proveedorCorreo.enviarCorreo).toHaveBeenCalledTimes(1);
    expect(proveedorCorreo.enviarCorreo.mock.calls[0][0].para).toBe(usuario.email);
  });

  it('cancelar varias veces, incluso a la vez, devuelve el espacio una sola vez', async () => {
    const { token } = await crearUsuario();
    const evento = await crearEvento();
    const otra = await crearUsuario();
    await reservar(otra.token, evento);
    const creada = await reservar(token, evento);
    const { id } = creada.body.datos.reservacion;
    proveedorCorreo.enviarCorreo.mockClear();

    const simultaneas = await Promise.all([cancelar(token, id), cancelar(token, id), cancelar(token, id)]);
    const repetida = await cancelar(token, id);

    expect([...simultaneas, repetida].every((r) => r.status === 200)).toBe(true);
    expect(await espaciosDe(evento)).toBe(9);
    expect(proveedorCorreo.enviarCorreo).toHaveBeenCalledTimes(1);
  });

  it('solo permite cancelar hasta 24 horas antes del evento', async () => {
    const { token } = await crearUsuario();
    const cercano = await crearEvento({ fecha: enHoras(23) });
    const justo = await crearEvento({ fecha: enHoras(25) });
    const reservaCercana = await reservar(token, cercano);
    const reservaJusta = await reservar(token, justo);

    const rechazada = await cancelar(token, reservaCercana.body.datos.reservacion.id);
    const aceptada = await cancelar(token, reservaJusta.body.datos.reservacion.id);

    expect(rechazada.status).toBe(409);
    expect(rechazada.body.error.mensaje).toBe('Solo puedes cancelar hasta 24 horas antes del evento');
    expect(await espaciosDe(cercano)).toBe(9);
    expect(aceptada.status).toBe(200);
  });

  it('responde 404 si la reservación es de otra persona o no existe', async () => {
    const dueno = await crearUsuario();
    const otro = await crearUsuario();
    const evento = await crearEvento();
    const creada = await reservar(dueno.token, evento);

    expect((await cancelar(otro.token, creada.body.datos.reservacion.id)).status).toBe(404);
    expect((await cancelar(dueno.token, nuevoId())).status).toBe(404);
    expect((await cancelar(dueno.token, 'abc')).status).toBe(400);
    expect((await cancelar(null, nuevoId())).status).toBe(401);
    expect(await espaciosDe(evento)).toBe(9);
  });

  it('un fallo del correo no impide la cancelación', async () => {
    const { token } = await crearUsuario();
    const evento = await crearEvento();
    const creada = await reservar(token, evento);
    proveedorCorreo.enviarCorreo.mockRejectedValue(new Error('proveedor caído'));
    jest.spyOn(console, 'error').mockImplementation(() => {});

    const respuesta = await cancelar(token, creada.body.datos.reservacion.id);

    expect(respuesta.status).toBe(200);
    console.error.mockRestore();
  });
});

describe('GET /api/reservations', () => {
  const listar = (token, consulta = '') => conSesion(request(app).get(`/api/reservations${consulta}`), token);

  it('lista solo el historial propio, del más reciente al más antiguo, con paginación', async () => {
    const { token } = await crearUsuario();
    const otro = await crearUsuario();
    const primero = await crearEvento({ nombre: 'Primero' });
    const segundo = await crearEvento({ nombre: 'Segundo' });
    await reservar(token, primero);
    await reservar(token, segundo);
    await reservar(otro.token, primero);

    const respuesta = await listar(token);
    const paginada = await listar(token, '?limit=1&page=2');

    expect(respuesta.body.datos.map((r) => r.evento.nombre)).toEqual(['Segundo', 'Primero']);
    expect(respuesta.body.paginacion.total).toBe(2);
    expect(paginada.body.datos.map((r) => r.evento.nombre)).toEqual(['Primero']);
  });

  it('filtra por estado e incluye las canceladas en el historial', async () => {
    const { token } = await crearUsuario();
    const evento = await crearEvento();
    const otroEvento = await crearEvento();
    const creada = await reservar(token, evento);
    await reservar(token, otroEvento);
    await cancelar(token, creada.body.datos.reservacion.id);

    const todas = await listar(token);
    const canceladas = await listar(token, '?status=cancelada');

    expect(todas.body.datos).toHaveLength(2);
    expect(canceladas.body.datos.map((r) => r.id)).toEqual([creada.body.datos.reservacion.id]);
  });

  it('rechaza parámetros inválidos y exige sesión', async () => {
    const { token } = await crearUsuario();

    expect((await listar(token, '?status=otra')).status).toBe(400);
    expect((await listar(null)).status).toBe(401);
  });
});

describe('GET /api/reservations/:id', () => {
  it('devuelve la reservación propia y oculta la ajena', async () => {
    const dueno = await crearUsuario();
    const otro = await crearUsuario();
    const evento = await crearEvento();
    const { id } = (await reservar(dueno.token, evento)).body.datos.reservacion;
    const consultar = (token) => conSesion(request(app).get(`/api/reservations/${id}`), token);

    expect((await consultar(dueno.token)).body.datos.reservacion.id).toBe(id);
    expect((await consultar(otro.token)).status).toBe(404);
  });
});

describe('cancelación de un evento con reservaciones', () => {
  it('cancela las reservaciones confirmadas y avisa a cada asistente', async () => {
    const organizador = await crearUsuario(ROLES.ORGANIZADOR);
    const evento = await crearEvento({ organizador: organizador.usuario._id });
    const ana = await crearUsuario();
    const luis = await crearUsuario();
    await reservar(ana.token, evento);
    const cancelada = await reservar(luis.token, evento);
    await cancelar(luis.token, cancelada.body.datos.reservacion.id);
    proveedorCorreo.enviarCorreo.mockClear();

    const respuesta = await conSesion(request(app).post(`/api/events/${evento._id}/cancel`), organizador.token);

    expect(respuesta.status).toBe(200);
    expect(await Reservacion.countDocuments({ estado: ESTADOS_RESERVACION.CONFIRMADA })).toBe(0);
    expect(proveedorCorreo.enviarCorreo).toHaveBeenCalledTimes(1);
    expect(proveedorCorreo.enviarCorreo.mock.calls[0][0].para).toBe(ana.usuario.email);
  });
});
