process.env.NODE_ENV = 'test';
process.env.JWT_SECRETO = 'secreto-de-pruebas-con-largo-suficiente';

jest.mock('../src/config/proveedorCorreo', () => ({ enviarCorreo: jest.fn().mockResolvedValue() }));

const request = require('supertest');
const jwt = require('jsonwebtoken');
const { crearApp } = require('../src/app');
const Usuario = require('../src/models/usuario.model');
const TokenRefresco = require('../src/models/tokenRefresco.model');
const authService = require('../src/services/auth.service');
const {
  iniciarBaseDatosEnMemoria,
  limpiarColecciones,
  detenerBaseDatosEnMemoria,
} = require('./ayudantes/baseDatosEnMemoria');

const app = crearApp();

const datosRegistro = { nombre: 'Ana Pérez', email: 'ana@correo.com', contrasena: 'Clave1234' };

const extraerCookieRefresco = (respuesta) =>
  respuesta.headers['set-cookie'].find((cookie) => cookie.startsWith('tokenRefresco=')).split(';')[0];

const crearUsuarioYAbrirSesion = async () => {
  await authService.registrar(datosRegistro);
  return request(app).post('/api/auth/login').send({ email: datosRegistro.email, contrasena: datosRegistro.contrasena });
};

beforeAll(iniciarBaseDatosEnMemoria, 120000);
afterEach(limpiarColecciones);
afterAll(detenerBaseDatosEnMemoria);

describe('POST /api/auth/register', () => {
  it('crea el usuario como asistente aunque el cuerpo pida otro rol, sin exponer la contraseña', async () => {
    const respuesta = await request(app)
      .post('/api/auth/register')
      .send({ ...datosRegistro, rol: 'administrador' });

    expect(respuesta.status).toBe(201);
    expect(respuesta.body.exito).toBe(true);
    expect(respuesta.body.datos.usuario).toMatchObject({
      nombre: 'Ana Pérez',
      email: 'ana@correo.com',
      rol: 'asistente',
      correoVerificado: false,
    });
    expect(JSON.stringify(respuesta.body)).not.toMatch(/contrasena|hash/i);
  });

  it('guarda la contraseña cifrada y nunca en texto plano', async () => {
    await authService.registrar(datosRegistro);

    const usuario = await Usuario.findOne({ email: datosRegistro.email }).select('+contrasenaHash');

    expect(usuario.contrasenaHash).not.toBe(datosRegistro.contrasena);
    expect(usuario.contrasenaHash).toMatch(/^\$2[aby]\$/);
  });

  it('rechaza un correo ya registrado sin distinguir mayúsculas', async () => {
    await authService.registrar(datosRegistro);

    const respuesta = await request(app)
      .post('/api/auth/register')
      .send({ ...datosRegistro, email: 'ANA@Correo.com' });

    expect(respuesta.status).toBe(409);
    expect(respuesta.body.error.mensaje).toBe('Ya existe una cuenta con ese correo electrónico');
  });

  it('rechaza datos inválidos con el detalle de cada campo', async () => {
    const respuesta = await request(app)
      .post('/api/auth/register')
      .send({ nombre: 'A', email: 'malo', contrasena: 'corta' });

    expect(respuesta.status).toBe(400);
    const camposInvalidos = respuesta.body.error.detalles.map((detalle) => detalle.campo);
    expect(camposInvalidos).toEqual(expect.arrayContaining(['nombre', 'email', 'contrasena']));
  });
});

describe('POST /api/auth/login', () => {
  it('entrega el token de acceso y guarda el refresco en una cookie httpOnly', async () => {
    const respuesta = await crearUsuarioYAbrirSesion();

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.datos.usuario.email).toBe('ana@correo.com');
    const { sub, rol, exp, iat } = jwt.decode(respuesta.body.datos.tokenAcceso);
    expect(rol).toBe('asistente');
    expect(sub).toBe(respuesta.body.datos.usuario.id);
    expect(exp - iat).toBe(15 * 60);
    const cookie = respuesta.headers['set-cookie'].find((c) => c.startsWith('tokenRefresco='));
    expect(cookie).toMatch(/HttpOnly/i);
  });

  it('guarda solo el hash del token de refresco', async () => {
    const respuesta = await crearUsuarioYAbrirSesion();
    const tokenRefresco = extraerCookieRefresco(respuesta).split('=')[1];

    expect(await TokenRefresco.countDocuments({ tokenHash: tokenRefresco })).toBe(0);
    expect(await TokenRefresco.countDocuments()).toBe(1);
  });

  it('responde igual con contraseña incorrecta y con correo inexistente', async () => {
    await authService.registrar(datosRegistro);

    const contrasenaMala = await request(app)
      .post('/api/auth/login')
      .send({ email: datosRegistro.email, contrasena: 'OtraClave99' });
    const correoInexistente = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nadie@correo.com', contrasena: 'Clave1234' });

    expect(contrasenaMala.status).toBe(401);
    expect(correoInexistente.status).toBe(401);
    expect(contrasenaMala.body).toEqual(correoInexistente.body);
    expect(contrasenaMala.body.error.mensaje).toBe('Correo o contraseña incorrectos');
  });

  it('impide el acceso a una cuenta suspendida', async () => {
    await authService.registrar(datosRegistro);
    await Usuario.updateOne({ email: datosRegistro.email }, { estado: 'suspendido' });

    const respuesta = await request(app)
      .post('/api/auth/login')
      .send({ email: datosRegistro.email, contrasena: datosRegistro.contrasena });

    expect(respuesta.status).toBe(403);
    expect(respuesta.body.error.codigo).toBe('PROHIBIDO');
  });
});

describe('GET /api/auth/me', () => {
  it('devuelve el usuario de la sesión con un token válido', async () => {
    const sesion = await crearUsuarioYAbrirSesion();

    const respuesta = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${sesion.body.datos.tokenAcceso}`);

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.datos.usuario.email).toBe('ana@correo.com');
  });

  it('responde 401 sin token, con token mal firmado y con token expirado', async () => {
    const sinToken = await request(app).get('/api/auth/me');
    const mal = await request(app).get('/api/auth/me').set('Authorization', 'Bearer abc.def.ghi');
    const expirado = jwt.sign({ rol: 'asistente' }, process.env.JWT_SECRETO, { subject: 'x', expiresIn: -10 });
    const conTokenExpirado = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${expirado}`);

    expect(sinToken.status).toBe(401);
    expect(mal.status).toBe(401);
    expect(conTokenExpirado.status).toBe(401);
    expect(conTokenExpirado.body.error.codigo).toBe('NO_AUTENTICADO');
  });
});

describe('POST /api/auth/renew', () => {
  it('entrega un nuevo par de tokens y deja inservible el refresco anterior', async () => {
    const sesion = await crearUsuarioYAbrirSesion();
    const cookieInicial = extraerCookieRefresco(sesion);

    const renovada = await request(app).post('/api/auth/renew').set('Cookie', cookieInicial);
    const cookieNueva = extraerCookieRefresco(renovada);

    expect(renovada.status).toBe(200);
    expect(renovada.body.datos.tokenAcceso).toBeDefined();
    expect(cookieNueva).not.toBe(cookieInicial);

    const reutilizada = await request(app).post('/api/auth/renew').set('Cookie', cookieInicial);
    expect(reutilizada.status).toBe(401);
  });

  it('al detectar reutilización de un refresco revoca todas las sesiones del usuario', async () => {
    const sesion = await crearUsuarioYAbrirSesion();
    const cookieInicial = extraerCookieRefresco(sesion);
    const renovada = await request(app).post('/api/auth/renew').set('Cookie', cookieInicial);
    const cookieNueva = extraerCookieRefresco(renovada);

    await request(app).post('/api/auth/renew').set('Cookie', cookieInicial);
    const conCookieNueva = await request(app).post('/api/auth/renew').set('Cookie', cookieNueva);

    expect(conCookieNueva.status).toBe(401);
  });

  it('responde 401 sin cookie y con un token desconocido', async () => {
    const sinCookie = await request(app).post('/api/auth/renew');
    const desconocido = await request(app).post('/api/auth/renew').set('Cookie', 'tokenRefresco=inventado');

    expect(sinCookie.status).toBe(401);
    expect(desconocido.status).toBe(401);
  });

  it('no renueva la sesión de un usuario suspendido', async () => {
    const sesion = await crearUsuarioYAbrirSesion();
    await Usuario.updateOne({ email: datosRegistro.email }, { estado: 'suspendido' });

    const respuesta = await request(app).post('/api/auth/renew').set('Cookie', extraerCookieRefresco(sesion));

    expect(respuesta.status).toBe(401);
  });
});

describe('POST /api/auth/logout', () => {
  it('revoca el refresco, limpia la cookie e impide renovar después', async () => {
    const sesion = await crearUsuarioYAbrirSesion();
    const cookie = extraerCookieRefresco(sesion);

    const cierre = await request(app).post('/api/auth/logout').set('Cookie', cookie);
    const renovacion = await request(app).post('/api/auth/renew').set('Cookie', cookie);

    expect(cierre.status).toBe(200);
    expect(cierre.body.datos.mensaje).toBe('Sesión cerrada correctamente');
    expect(extraerCookieRefresco(cierre)).toBe('tokenRefresco=');
    expect(renovacion.status).toBe(401);
  });

  it('responde éxito aunque no exista sesión', async () => {
    const respuesta = await request(app).post('/api/auth/logout');

    expect(respuesta.status).toBe(200);
  });
});
