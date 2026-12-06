process.env.NODE_ENV = 'test';

const mockEnviar = jest.fn();
const mockComandoSubida = jest.fn();
const mockComandoLectura = jest.fn();
const mockFirmar = jest.fn().mockResolvedValue('https://url-firmada');

jest.mock('@aws-sdk/client-s3', () => ({
  S3Client: jest.fn(() => ({ send: mockEnviar })),
  PutObjectCommand: jest.fn((parametros) => ({ tipo: 'subida', parametros: mockComandoSubida(parametros) })),
  GetObjectCommand: jest.fn((parametros) => ({ tipo: 'lectura', parametros: mockComandoLectura(parametros) })),
}));
jest.mock('@aws-sdk/s3-request-presigner', () => ({ getSignedUrl: (...argumentos) => mockFirmar(...argumentos) }));

const { entorno } = require('../src/config/entorno');
const { firmarSubida, firmarLectura } = require('../src/config/proveedorAlmacenamiento');

beforeAll(() => {
  entorno.s3Bucket = 'bucket-de-pruebas';
});

describe('proveedorAlmacenamiento', () => {
  it('firma la subida con bucket, clave, tipo, tamaño y vigencia', async () => {
    const url = await firmarSubida({ clave: 'eventos/a.png', tipoContenido: 'image/png', tamano: 10, segundos: 300 });

    expect(url).toBe('https://url-firmada');
    expect(mockComandoSubida).toHaveBeenCalledWith({
      Bucket: 'bucket-de-pruebas',
      Key: 'eventos/a.png',
      ContentType: 'image/png',
      ContentLength: 10,
    });
    expect(mockFirmar).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ tipo: 'subida' }), {
      expiresIn: 300,
    });
  });

  it('firma la lectura con bucket, clave y vigencia', async () => {
    await firmarLectura({ clave: 'reportes/r.pdf', segundos: 900 });

    expect(mockComandoLectura).toHaveBeenCalledWith({ Bucket: 'bucket-de-pruebas', Key: 'reportes/r.pdf' });
    expect(mockFirmar).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ tipo: 'lectura' }), {
      expiresIn: 900,
    });
  });
});
