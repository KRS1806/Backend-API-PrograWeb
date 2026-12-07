process.env.NODE_ENV = 'test';

const { entorno } = require('../src/config/entorno');
const { solicitarReporte } = require('../src/config/proveedorReportes');

const respuestaDe = (estado, cuerpo) => ({ ok: estado >= 200 && estado < 300, status: estado, json: async () => cuerpo });

beforeAll(() => {
  entorno.reportesUrl = 'https://gateway.prueba/reportes';
  entorno.reportesClaveApi = 'clave-secreta';
});
beforeEach(() => {
  global.fetch = jest.fn();
  jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe('proveedorReportes', () => {
  it('llama al API Gateway con la clave y devuelve los datos del reporte', async () => {
    global.fetch.mockResolvedValue(respuestaDe(200, { exito: true, datos: { clave: 'reportes/a.pdf', eventos: 2 } }));

    const datos = await solicitarReporte({ organizadorId: 'abc', formato: 'csv' });

    expect(datos).toEqual({ clave: 'reportes/a.pdf', eventos: 2 });
    const [url, opciones] = global.fetch.mock.calls[0];
    expect(url).toBe('https://gateway.prueba/reportes');
    expect(opciones.method).toBe('POST');
    expect(opciones.headers['x-api-key']).toBe('clave-secreta');
    expect(JSON.parse(opciones.body)).toEqual({ organizadorId: 'abc', formato: 'csv' });
  });

  it('responde 502 si el servicio contesta con error', async () => {
    global.fetch.mockResolvedValue(respuestaDe(401, { exito: false, error: { mensaje: 'Clave de API inválida' } }));

    await expect(solicitarReporte({ organizadorId: 'abc', formato: 'pdf' })).rejects.toMatchObject({ estado: 502 });
  });

  it('responde 502 si no se puede contactar el servicio', async () => {
    global.fetch.mockRejectedValue(new Error('fallo de red'));

    await expect(solicitarReporte({ organizadorId: 'abc', formato: 'pdf' })).rejects.toMatchObject({ estado: 502 });
  });

  it('responde 502 si el servicio no está configurado', async () => {
    entorno.reportesUrl = undefined;

    await expect(solicitarReporte({ organizadorId: 'abc', formato: 'pdf' })).rejects.toMatchObject({ estado: 502 });
    expect(global.fetch).not.toHaveBeenCalled();
    entorno.reportesUrl = 'https://gateway.prueba/reportes';
  });
});
