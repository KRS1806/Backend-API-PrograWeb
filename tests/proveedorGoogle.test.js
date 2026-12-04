process.env.NODE_ENV = 'test';
process.env.GOOGLE_CLIENT_ID = 'cliente-de-pruebas.apps.googleusercontent.com';

const mockVerificarIdToken = jest.fn();
jest.mock('google-auth-library', () => ({
  OAuth2Client: jest.fn(() => ({ verifyIdToken: mockVerificarIdToken })),
}));

const { verificarCredencialGoogle } = require('../src/config/proveedorGoogle');

beforeEach(() => mockVerificarIdToken.mockReset());

describe('verificarCredencialGoogle', () => {
  it('valida la credencial exigiendo que fue emitida para nuestro client id', async () => {
    const datos = { sub: 'g-1', email: 'ana@correo.com', email_verified: true };
    mockVerificarIdToken.mockResolvedValue({ getPayload: () => datos });

    const resultado = await verificarCredencialGoogle('credencial');

    expect(mockVerificarIdToken).toHaveBeenCalledWith({
      idToken: 'credencial',
      audience: 'cliente-de-pruebas.apps.googleusercontent.com',
    });
    expect(resultado).toEqual(datos);
  });

  it('responde con un error de autenticación en español si Google rechaza la credencial', async () => {
    mockVerificarIdToken.mockRejectedValue(new Error('Wrong recipient, payload audience != requiredAudience'));

    await expect(verificarCredencialGoogle('ajena')).rejects.toMatchObject({
      estado: 401,
      codigo: 'NO_AUTENTICADO',
      message: 'No se pudo validar tu cuenta de Google',
    });
  });

  it('rechaza una credencial que no trae sub o correo', async () => {
    mockVerificarIdToken.mockResolvedValue({ getPayload: () => ({ sub: 'g-1' }) });

    await expect(verificarCredencialGoogle('incompleta')).rejects.toMatchObject({ estado: 401 });
  });
});
