process.env.NODE_ENV = 'test';

const express = require('express');
const request = require('supertest');
const { z } = require('zod');
const validar = require('../src/middlewares/validar');
const manejadorErrores = require('../src/middlewares/manejadorErrores');
const { crearLimitador } = require('../src/middlewares/limitadorPeticiones');
const { crearErrorApi } = require('../src/utils/errorApi');

const crearAppDePrueba = (configurarRutas) => {
  const app = express();
  app.use(express.json());
  configurarRutas(app);
  app.use(manejadorErrores);
  return app;
};

describe('validar', () => {
  const esquemaRegistro = {
    body: z.object({
      email: z.string({ error: 'El correo es obligatorio' }).email('El correo no es válido'),
      edad: z.coerce.number().int().min(18, 'Debes ser mayor de edad'),
    }),
    query: z.object({ pagina: z.coerce.number().int().min(1).default(1) }),
  };

  const app = crearAppDePrueba((aplicacion) => {
    aplicacion.post('/registro', validar(esquemaRegistro), (req, res) => res.json(req.datosValidados));
  });

  it('deja pasar datos válidos y entrega los datos ya convertidos', async () => {
    const respuesta = await request(app).post('/registro?pagina=2').send({ email: 'ana@correo.com', edad: '25' });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual({ body: { email: 'ana@correo.com', edad: 25 }, query: { pagina: 2 } });
  });

  it('aplica los valores por defecto del esquema', async () => {
    const respuesta = await request(app).post('/registro').send({ email: 'ana@correo.com', edad: 30 });

    expect(respuesta.body.query.pagina).toBe(1);
  });

  it('responde 400 con el detalle de cada campo inválido en español', async () => {
    const respuesta = await request(app).post('/registro').send({ email: 'malo', edad: 10 });

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.exito).toBe(false);
    expect(respuesta.body.error.codigo).toBe('SOLICITUD_INVALIDA');
    expect(respuesta.body.error.mensaje).toBe('Los datos enviados no son válidos');
    expect(respuesta.body.error.detalles).toEqual([
      { origen: 'body', campo: 'email', mensaje: 'El correo no es válido' },
      { origen: 'body', campo: 'edad', mensaje: 'Debes ser mayor de edad' },
    ]);
  });

  it('valida también los parámetros de la ruta', async () => {
    const appConParametros = crearAppDePrueba((aplicacion) => {
      aplicacion.get('/eventos/:id', validar({ params: z.object({ id: z.string().length(24, 'Identificador inválido') }) }), (req, res) =>
        res.json(req.datosValidados.params)
      );
    });

    const respuesta = await request(appConParametros).get('/eventos/123');

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.error.detalles[0]).toEqual({ origen: 'params', campo: 'id', mensaje: 'Identificador inválido' });
  });
});

describe('manejadorErrores', () => {
  it('devuelve el estado y el código de un error de la API', async () => {
    const app = crearAppDePrueba((aplicacion) => {
      aplicacion.get('/falla', (req, res, next) =>
        next(crearErrorApi({ estado: 409, codigo: 'CONFLICTO', mensaje: 'Ya existe' }))
      );
    });

    const respuesta = await request(app).get('/falla');

    expect(respuesta.status).toBe(409);
    expect(respuesta.body).toEqual({ exito: false, error: { codigo: 'CONFLICTO', mensaje: 'Ya existe' } });
  });

  it('oculta los detalles de un error inesperado', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const app = crearAppDePrueba((aplicacion) => {
      aplicacion.get('/explota', () => {
        throw new Error('detalle interno secreto');
      });
    });

    const respuesta = await request(app).get('/explota');

    expect(respuesta.status).toBe(500);
    expect(respuesta.body.error.codigo).toBe('ERROR_INTERNO');
    expect(JSON.stringify(respuesta.body)).not.toContain('secreto');
  });
});

describe('crearLimitador', () => {
  it('responde 429 en español al superar el máximo de peticiones', async () => {
    const app = crearAppDePrueba((aplicacion) => {
      aplicacion.use(crearLimitador({ ventanaMs: 60000, maximo: 2 }));
      aplicacion.get('/ping', (req, res) => res.json({ ok: true }));
    });

    await request(app).get('/ping');
    await request(app).get('/ping');
    const respuesta = await request(app).get('/ping');

    expect(respuesta.status).toBe(429);
    expect(respuesta.body.error.codigo).toBe('DEMASIADAS_PETICIONES');
  });
});
