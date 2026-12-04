process.env.NODE_ENV = 'test';

const mongoose = require('mongoose');
const Usuario = require('../src/models/usuario.model');
const Evento = require('../src/models/evento.model');
const Reservacion = require('../src/models/reservacion.model');
const Entrada = require('../src/models/entrada.model');
const Comentario = require('../src/models/comentario.model');
const { ESTADOS_RESERVACION } = require('../src/utils/constantes');
const {
  iniciarBaseDatosEnMemoria,
  limpiarColecciones,
  detenerBaseDatosEnMemoria,
} = require('./ayudantes/baseDatosEnMemoria');

const nuevoId = () => new mongoose.Types.ObjectId();

const datosUsuario = (sobrescribir = {}) => ({
  nombre: 'Ana Pérez',
  email: 'ana@correo.com',
  contrasenaHash: 'hash',
  ...sobrescribir,
});

const datosEvento = (sobrescribir = {}) => ({
  nombre: 'Concierto',
  descripcion: 'Concierto de rock',
  categoria: nuevoId(),
  ubicacion: { direccion: 'Parque Central', ciudad: 'San José' },
  fecha: new Date(Date.now() + 86400000),
  capacidadMaxima: 50,
  organizador: nuevoId(),
  ...sobrescribir,
});

beforeAll(iniciarBaseDatosEnMemoria, 120000);
afterEach(limpiarColecciones);
afterAll(detenerBaseDatosEnMemoria);

describe('Usuario', () => {
  it('asigna rol asistente, estado activo y correo sin verificar por defecto', async () => {
    const usuario = await Usuario.create(datosUsuario());

    expect(usuario.rol).toBe('asistente');
    expect(usuario.estado).toBe('activo');
    expect(usuario.correoVerificado).toBe(false);
  });

  it('exige contraseña o cuenta de Google', async () => {
    await expect(Usuario.create(datosUsuario({ contrasenaHash: undefined }))).rejects.toThrow(
      'El usuario debe tener contraseña o cuenta de Google'
    );
    await expect(Usuario.create(datosUsuario({ contrasenaHash: undefined, googleId: 'g-1' }))).resolves.toBeDefined();
  });

  it('no devuelve el hash de contraseña en las consultas normales', async () => {
    await Usuario.create(datosUsuario());

    const usuario = await Usuario.findOne({ email: 'ana@correo.com' });

    expect(usuario.contrasenaHash).toBeUndefined();
  });
});

describe('Evento', () => {
  it('inicia con borrador, precio gratuito y espacios iguales a la capacidad', async () => {
    const evento = await Evento.create(datosEvento());

    expect(evento.estado).toBe('borrador');
    expect(evento.precio).toBe(0);
    expect(evento.espaciosDisponibles).toBe(50);
  });

  it('rechaza espacios disponibles mayores a la capacidad', async () => {
    await expect(Evento.create(datosEvento({ espaciosDisponibles: 60 }))).rejects.toThrow(
      'Los espacios disponibles no pueden superar la capacidad máxima'
    );
  });

  it('rechaza espacios negativos, capacidad menor a 1 y precio negativo', async () => {
    await expect(Evento.create(datosEvento({ espaciosDisponibles: -1 }))).rejects.toThrow(
      'Los espacios disponibles no pueden ser negativos'
    );
    await expect(Evento.create(datosEvento({ capacidadMaxima: 0 }))).rejects.toThrow();
    await expect(Evento.create(datosEvento({ precio: -5 }))).rejects.toThrow('El precio no puede ser negativo');
  });
});

describe('Reservacion', () => {
  it('impide dos reservaciones confirmadas del mismo usuario en el mismo evento', async () => {
    const datos = { evento: nuevoId(), usuario: nuevoId() };
    await Reservacion.create(datos);

    await expect(Reservacion.create(datos)).rejects.toMatchObject({ code: 11000 });
  });

  it('permite reservar de nuevo después de cancelar', async () => {
    const datos = { evento: nuevoId(), usuario: nuevoId() };
    await Reservacion.create({ ...datos, estado: ESTADOS_RESERVACION.CANCELADA });

    await expect(Reservacion.create(datos)).resolves.toBeDefined();
  });
});

describe('Entrada', () => {
  it('genera un código único y estado válida por defecto', async () => {
    const base = { evento: nuevoId(), usuario: nuevoId() };
    const primera = await Entrada.create({ ...base, reservacion: nuevoId() });
    const segunda = await Entrada.create({ ...base, reservacion: nuevoId() });

    expect(primera.estado).toBe('valida');
    expect(primera.codigo).not.toBe(segunda.codigo);
  });

  it('permite una sola entrada por reservación', async () => {
    const datos = { evento: nuevoId(), usuario: nuevoId(), reservacion: nuevoId() };
    await Entrada.create(datos);

    await expect(Entrada.create(datos)).rejects.toMatchObject({ code: 11000 });
  });
});

describe('Comentario', () => {
  it('rechaza calificaciones fuera de 1 a 5', async () => {
    const base = { evento: nuevoId(), usuario: nuevoId() };

    await expect(Comentario.create({ ...base, calificacion: 0 })).rejects.toThrow('La calificación mínima es 1');
    await expect(Comentario.create({ ...base, calificacion: 6 })).rejects.toThrow('La calificación máxima es 5');
  });

  it('permite un solo comentario por usuario y evento', async () => {
    const datos = { evento: nuevoId(), usuario: nuevoId(), calificacion: 4 };
    await Comentario.create(datos);

    await expect(Comentario.create(datos)).rejects.toMatchObject({ code: 11000 });
  });
});
