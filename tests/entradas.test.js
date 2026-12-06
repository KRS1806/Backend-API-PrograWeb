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
const Entrada = require('../src/models/entrada.model');
const { ROLES, ESTADOS_EVENTO, ESTADOS_ENTRADA } = require('../src/utils/constantes');
const { firmarTokenAcceso } = require('../src/utils/tokens');
const { firmarCodigoEntrada, extraerCodigoEntrada } = require('../src/utils/firmaEntrada');
const {
  iniciarBaseDatosEnMemoria,
  limpiarColecciones,
  detenerBaseDatosEnMemoria,
} = require('./ayudantes/baseDatosEnMemoria');

const app = crearApp();

const HORA = 60 * 60 * 1000;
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

const crearEvento = async (organizador, extra = {}) => {
  const categoria = await Categoria.create({ nombre: `Categoría ${nuevoId()}` });
  return Evento.create({
    nombre: 'Concierto de verano',
    descripcion: 'Un concierto al aire libre para toda la familia',
    categoria: categoria._id,
    ubicacion: { direccion: 'Parque central', ciudad: 'San José' },
    fecha: new Date(Date.now() + 72 * HORA),
    capacidadMaxima: 10,
    estado: ESTADOS_EVENTO.PUBLICADO,
    organizador: organizador?._id ?? nuevoId(),
    ...extra,
  });
};

const conSesion = (peticion, token) => (token ? peticion.set('Authorization', `Bearer ${token}`) : peticion);
const reservar = (token, evento) => conSesion(request(app).post('/api/reservations'), token).send({ evento: String(evento._id) });
const cancelarReservacion = (token, id) => conSesion(request(app).post(`/api/reservations/${id}/cancel`), token);
const obtenerEntrada = (token, id) => conSesion(request(app).get(`/api/tickets/${id}`), token);
const validar = (token, codigo) => conSesion(request(app).post('/api/tickets/validate'), token).send({ codigo });

const reservarYObtenerEntrada = async (asistente, evento) => {
  const respuesta = await reservar(asistente.token, evento);
  const entrada = await Entrada.findById(respuesta.body.datos.entrada.id);
  return { respuesta, entrada, contenidoQr: firmarCodigoEntrada(entrada.codigo) };
};

beforeAll(iniciarBaseDatosEnMemoria, 120000);
beforeEach(() => proveedorCorreo.enviarCorreo.mockClear().mockResolvedValue());
afterEach(limpiarColecciones);
afterAll(detenerBaseDatosEnMemoria);

describe('generación de la entrada al reservar', () => {
  it('crea una entrada válida con código único y la devuelve junto a la reservación', async () => {
    const asistente = await crearUsuario();
    const evento = await crearEvento();

    const { respuesta, entrada } = await reservarYObtenerEntrada(asistente, evento);

    expect(respuesta.status).toBe(201);
    expect(respuesta.body.datos.entrada).toEqual({ id: String(entrada._id), codigo: entrada.codigo });
    expect(entrada).toMatchObject({ estado: ESTADOS_ENTRADA.VALIDA, usuario: asistente.usuario._id, evento: evento._id });
    expect(entrada.codigo).toMatch(/^[0-9a-f-]{36}$/);
    expect(String(entrada.reservacion)).toBe(respuesta.body.datos.reservacion.id);
  });

  it('envía al asistente el correo de confirmación con el código de la entrada', async () => {
    const asistente = await crearUsuario();
    const evento = await crearEvento();

    const { entrada } = await reservarYObtenerEntrada(asistente, evento);

    const correo = proveedorCorreo.enviarCorreo.mock.calls.at(-1)[0];
    expect(correo.para).toBe(asistente.usuario.email);
    expect(correo.texto).toContain(entrada.codigo);
  });

  it('la reservación se completa aunque falle el correo', async () => {
    const asistente = await crearUsuario();
    proveedorCorreo.enviarCorreo.mockRejectedValue(new Error('proveedor caído'));
    jest.spyOn(console, 'error').mockImplementation(() => {});

    const respuesta = await reservar(asistente.token, await crearEvento());

    expect(respuesta.status).toBe(201);
    console.error.mockRestore();
  });

  it('si no se puede crear la entrada, deshace la reservación y devuelve el espacio', async () => {
    const asistente = await crearUsuario();
    const evento = await crearEvento();
    jest.spyOn(Entrada, 'create').mockRejectedValueOnce(new Error('fallo de base de datos'));
    jest.spyOn(console, 'error').mockImplementation(() => {});

    const respuesta = await reservar(asistente.token, evento);

    expect(respuesta.status).toBe(500);
    expect(await Reservacion.countDocuments()).toBe(0);
    expect((await Evento.findById(evento._id)).espaciosDisponibles).toBe(10);
    console.error.mockRestore();
  });
});

describe('GET /api/tickets/:id', () => {
  it('entrega al dueño la entrada completa con su imagen QR', async () => {
    const asistente = await crearUsuario();
    const evento = await crearEvento();
    const { entrada } = await reservarYObtenerEntrada(asistente, evento);

    const respuesta = await obtenerEntrada(asistente.token, entrada._id);

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.datos.entrada).toMatchObject({
      id: String(entrada._id),
      codigo: entrada.codigo,
      estado: ESTADOS_ENTRADA.VALIDA,
      evento: { id: String(evento._id), nombre: 'Concierto de verano' },
      asistente: { nombre: 'Ana Pérez', email: asistente.usuario.email },
    });
    expect(respuesta.body.datos.entrada.reservadaEn).toBeDefined();
    expect(respuesta.body.datos.entrada.qr).toMatch(/^data:image\/png;base64,/);
  });

  it('oculta la entrada de otra persona y exige sesión', async () => {
    const asistente = await crearUsuario();
    const otro = await crearUsuario();
    const { entrada } = await reservarYObtenerEntrada(asistente, await crearEvento());

    expect((await obtenerEntrada(otro.token, entrada._id)).status).toBe(404);
    expect((await obtenerEntrada(null, entrada._id)).status).toBe(401);
    expect((await obtenerEntrada(asistente.token, 'abc')).status).toBe(400);
    expect((await obtenerEntrada(asistente.token, nuevoId())).status).toBe(404);
  });
});

describe('GET /api/tickets', () => {
  const listar = (token, consulta = '') => conSesion(request(app).get(`/api/tickets${consulta}`), token);

  it('lista solo las entradas propias, filtra por estado y pagina', async () => {
    const asistente = await crearUsuario();
    const otro = await crearUsuario();
    const primero = await crearEvento(null, { nombre: 'Primero' });
    const segundo = await crearEvento(null, { nombre: 'Segundo' });
    const cancelada = await reservar(asistente.token, primero);
    await reservar(asistente.token, segundo);
    await reservar(otro.token, primero);
    await cancelarReservacion(asistente.token, cancelada.body.datos.reservacion.id);

    const todas = await listar(asistente.token);
    const anuladas = await listar(asistente.token, '?status=anulada');
    const paginada = await listar(asistente.token, '?limit=1&page=2');

    expect(todas.body.datos.map((e) => e.evento.nombre)).toEqual(['Segundo', 'Primero']);
    expect(todas.body.datos[0].qr).toBeUndefined();
    expect(anuladas.body.datos.map((e) => e.evento.nombre)).toEqual(['Primero']);
    expect(paginada.body.paginacion).toMatchObject({ total: 2, totalPaginas: 2 });
    expect((await listar(asistente.token, '?status=otra')).status).toBe(400);
    expect((await listar(null)).status).toBe(401);
  });
});

describe('anulación de entradas', () => {
  it('al cancelar la reservación la entrada queda anulada y deja de mostrar QR', async () => {
    const asistente = await crearUsuario();
    const { respuesta, entrada, contenidoQr } = await reservarYObtenerEntrada(asistente, await crearEvento());
    await cancelarReservacion(asistente.token, respuesta.body.datos.reservacion.id);

    const detalle = await obtenerEntrada(asistente.token, entrada._id);

    expect(detalle.body.datos.entrada.estado).toBe(ESTADOS_ENTRADA.ANULADA);
    expect(detalle.body.datos.entrada.qr).toBeUndefined();
    const organizador = await crearUsuario(ROLES.ADMINISTRADOR);
    expect((await validar(organizador.token, contenidoQr)).body.error.mensaje).toBe('La entrada fue anulada');
  });

  it('al cancelar el evento se anulan las entradas de todos los asistentes', async () => {
    const organizador = await crearUsuario(ROLES.ORGANIZADOR);
    const evento = await crearEvento(organizador.usuario);
    const ana = await crearUsuario();
    const luis = await crearUsuario();
    await reservar(ana.token, evento);
    await reservar(luis.token, evento);

    await conSesion(request(app).post(`/api/events/${evento._id}/cancel`), organizador.token);

    expect(await Entrada.countDocuments({ estado: ESTADOS_ENTRADA.ANULADA })).toBe(2);
    expect(await Entrada.countDocuments({ estado: ESTADOS_ENTRADA.VALIDA })).toBe(0);
  });
});

describe('POST /api/tickets/validate', () => {
  it('el organizador del evento marca la entrada como usada', async () => {
    const organizador = await crearUsuario(ROLES.ORGANIZADOR);
    const asistente = await crearUsuario();
    const evento = await crearEvento(organizador.usuario);
    const { entrada, contenidoQr } = await reservarYObtenerEntrada(asistente, evento);

    const respuesta = await validar(organizador.token, contenidoQr);

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.datos.entrada).toMatchObject({
      estado: ESTADOS_ENTRADA.USADA,
      asistente: { nombre: 'Ana Pérez' },
      evento: { nombre: 'Concierto de verano' },
    });
    expect(respuesta.body.datos.entrada.usadaEn).toBeDefined();
    expect((await Entrada.findById(entrada._id)).estado).toBe(ESTADOS_ENTRADA.USADA);
  });

  it('una entrada no se puede usar dos veces, ni con peticiones simultáneas', async () => {
    const organizador = await crearUsuario(ROLES.ORGANIZADOR);
    const evento = await crearEvento(organizador.usuario);
    const { contenidoQr } = await reservarYObtenerEntrada(await crearUsuario(), evento);
    const { contenidoQr: otroQr } = await reservarYObtenerEntrada(await crearUsuario(), evento);

    const simultaneas = await Promise.all([validar(organizador.token, contenidoQr), validar(organizador.token, contenidoQr)]);
    const repetida = await validar(organizador.token, otroQr).then(() => validar(organizador.token, otroQr));

    expect(simultaneas.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(repetida.status).toBe(409);
    expect(repetida.body.error.mensaje).toBe('La entrada ya fue utilizada');
  });

  it('rechaza un QR alterado, sin firma o de otra clave sin tocar la entrada', async () => {
    const organizador = await crearUsuario(ROLES.ORGANIZADOR);
    const evento = await crearEvento(organizador.usuario);
    const { entrada, contenidoQr } = await reservarYObtenerEntrada(await crearUsuario(), evento);
    const alterado = `${contenidoQr.slice(0, -2)}xx`;

    for (const invalido of [alterado, entrada.codigo, 'texto.cualquiera', `${nuevoId()}.${contenidoQr.split('.')[1]}`]) {
      const respuesta = await validar(organizador.token, invalido);
      expect(respuesta.status).toBe(400);
      expect(respuesta.body.error.mensaje).toBe('El código QR no es válido');
    }
    expect((await Entrada.findById(entrada._id)).estado).toBe(ESTADOS_ENTRADA.VALIDA);
  });

  it('responde 404 si la firma es correcta pero la entrada no existe', async () => {
    const organizador = await crearUsuario(ROLES.ORGANIZADOR);

    expect((await validar(organizador.token, firmarCodigoEntrada('11111111-1111-1111-1111-111111111111'))).status).toBe(404);
  });

  it('solo valida el organizador del evento o un administrador', async () => {
    const organizador = await crearUsuario(ROLES.ORGANIZADOR);
    const ajeno = await crearUsuario(ROLES.ORGANIZADOR);
    const admin = await crearUsuario(ROLES.ADMINISTRADOR);
    const asistente = await crearUsuario();
    const evento = await crearEvento(organizador.usuario);
    const { entrada, contenidoQr } = await reservarYObtenerEntrada(asistente, evento);

    expect((await validar(null, contenidoQr)).status).toBe(401);
    expect((await validar(asistente.token, contenidoQr)).status).toBe(403);
    expect((await validar(ajeno.token, contenidoQr)).status).toBe(403);
    expect((await Entrada.findById(entrada._id)).estado).toBe(ESTADOS_ENTRADA.VALIDA);
    expect((await validar(admin.token, contenidoQr)).status).toBe(200);
  });

  it('exige el contenido del QR', async () => {
    const organizador = await crearUsuario(ROLES.ORGANIZADOR);

    const respuesta = await conSesion(request(app).post('/api/tickets/validate'), organizador.token).send({});

    expect(respuesta.status).toBe(400);
  });

  it('el contenido de un QR no sirve como token de sesión', async () => {
    const asistente = await crearUsuario();
    const { contenidoQr } = await reservarYObtenerEntrada(asistente, await crearEvento());

    expect((await obtenerEntrada(contenidoQr, nuevoId())).status).toBe(401);
  });
});

describe('firma del código de la entrada', () => {
  it('conserva el código original y rechaza contenido manipulado', () => {
    const contenido = firmarCodigoEntrada('abc-123');

    expect(extraerCodigoEntrada(contenido)).toBe('abc-123');
    expect(() => extraerCodigoEntrada(`${contenido}x`)).toThrow('El código QR no es válido');
    expect(() => extraerCodigoEntrada('')).toThrow('El código QR no es válido');
    expect(() => extraerCodigoEntrada(`${contenido}.extra`)).toThrow('El código QR no es válido');
  });
});
