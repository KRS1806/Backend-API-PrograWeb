process.env.NODE_ENV = 'test';
process.env.JWT_SECRETO = 'secreto-de-pruebas-con-largo-suficiente';

const express = require('express');
const request = require('supertest');
const autenticar = require('../src/middlewares/autenticar');
const autorizarRoles = require('../src/middlewares/autorizarRoles');
const manejadorErrores = require('../src/middlewares/manejadorErrores');
const Usuario = require('../src/models/usuario.model');
const { ROLES } = require('../src/utils/constantes');
const { firmarTokenAcceso } = require('../src/utils/tokens');
const { asegurarPropietario } = require('../src/utils/autorizacion');
const {
  iniciarBaseDatosEnMemoria,
  limpiarColecciones,
  detenerBaseDatosEnMemoria,
} = require('./ayudantes/baseDatosEnMemoria');

const app = express();
app.get('/solo-administrador', autenticar, autorizarRoles(ROLES.ADMINISTRADOR), (req, res) => res.json({ ok: true }));
app.get('/organizador-o-administrador', autenticar, autorizarRoles(ROLES.ORGANIZADOR, ROLES.ADMINISTRADOR), (req, res) =>
  res.json({ usuario: req.usuario })
);
app.get('/sin-autenticar', autorizarRoles(ROLES.ADMINISTRADOR), (req, res) => res.json({ ok: true }));
app.use(manejadorErrores);

const crearUsuarioConToken = async (rol, sobrescribir = {}) => {
  const usuario = await Usuario.create({
    nombre: 'Usuario',
    email: `${rol}-${new Date().getTime()}${Math.random()}@correo.com`,
    contrasenaHash: 'hash',
    rol,
    ...sobrescribir,
  });
  return { usuario, token: firmarTokenAcceso(usuario) };
};

const consultar = (ruta, token) => {
  const peticion = request(app).get(ruta);
  return token ? peticion.set('Authorization', `Bearer ${token}`) : peticion;
};

beforeAll(iniciarBaseDatosEnMemoria, 120000);
afterEach(limpiarColecciones);
afterAll(detenerBaseDatosEnMemoria);

describe('autorizarRoles', () => {
  it('responde 403 en español a los demás roles', async () => {
    const organizador = await crearUsuarioConToken(ROLES.ORGANIZADOR);
    const asistente = await crearUsuarioConToken(ROLES.ASISTENTE);

    const respuestaOrganizador = await consultar('/solo-administrador', organizador.token);
    const respuestaAsistente = await consultar('/solo-administrador', asistente.token);

    expect(respuestaOrganizador.status).toBe(403);
    expect(respuestaAsistente.status).toBe(403);
    expect(respuestaAsistente.body.error).toEqual({
      codigo: 'PROHIBIDO',
      mensaje: 'No tienes permisos para realizar esta acción',
    });
  });

  it('acepta varios roles y entrega el usuario en la petición', async () => {
    const organizador = await crearUsuarioConToken(ROLES.ORGANIZADOR);
    const asistente = await crearUsuarioConToken(ROLES.ASISTENTE);

    const permitido = await consultar('/organizador-o-administrador', organizador.token);
    const rechazado = await consultar('/organizador-o-administrador', asistente.token);

    expect(permitido.body.usuario).toEqual({ id: String(organizador.usuario._id), rol: ROLES.ORGANIZADOR });
    expect(rechazado.status).toBe(403);
  });

  it('responde 401 si no hay autenticación previa', async () => {
    const respuesta = await consultar('/sin-autenticar');

    expect(respuesta.status).toBe(401);
  });
});

describe('autenticar con datos actuales del usuario', () => {
  it('toma el rol de la base de datos y no del token', async () => {
    const { usuario } = await crearUsuarioConToken(ROLES.ADMINISTRADOR);
    const tokenViejo = firmarTokenAcceso(usuario);
    await Usuario.updateOne({ _id: usuario._id }, { rol: ROLES.ASISTENTE });

    const respuesta = await consultar('/solo-administrador', tokenViejo);

    expect(respuesta.status).toBe(403);
  });

  it('responde 401 si el usuario del token ya no existe', async () => {
    const { usuario, token } = await crearUsuarioConToken(ROLES.ADMINISTRADOR);
    await Usuario.deleteOne({ _id: usuario._id });

    const respuesta = await consultar('/solo-administrador', token);

    expect(respuesta.status).toBe(401);
  });
});

describe('asegurarPropietario', () => {
  const dueno = { id: 'abc123', rol: ROLES.ORGANIZADOR };

  it('permite al propietario sin importar el tipo del identificador', () => {
    expect(() => asegurarPropietario(dueno, 'abc123')).not.toThrow();
    expect(() => asegurarPropietario({ id: '507f1f77bcf86cd799439011', rol: ROLES.ORGANIZADOR }, new (require('mongoose').Types.ObjectId)('507f1f77bcf86cd799439011'))).not.toThrow();
  });

  it('rechaza con 403 a quien no es propietario', () => {
    expect(() => asegurarPropietario(dueno, 'otro')).toThrow(expect.objectContaining({ estado: 403, codigo: 'PROHIBIDO' }));
  });

  it('el administrador solo pasa cuando se le permite explícitamente', () => {
    const administrador = { id: 'admin', rol: ROLES.ADMINISTRADOR };

    expect(() => asegurarPropietario(administrador, 'abc123')).toThrow(expect.objectContaining({ estado: 403 }));
    expect(() => asegurarPropietario(administrador, 'abc123', { permitirAdministrador: true })).not.toThrow();
  });

  it('permitirAdministrador no abre la puerta a otros roles', () => {
    expect(() => asegurarPropietario(dueno, 'otro', { permitirAdministrador: true })).toThrow(
      expect.objectContaining({ estado: 403 })
    );
  });
});
