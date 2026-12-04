process.env.NODE_ENV = 'test';
process.env.RESEND_API_KEY = 're_clave_de_pruebas';
process.env.URL_FRONTEND = 'https://eventhub.test';

const mockEnviar = jest.fn();
jest.mock('resend', () => ({ Resend: jest.fn(() => ({ emails: { send: mockEnviar } })) }));

const { entorno } = require('../src/config/entorno');
const correoService = require('../src/services/correo.service');

const usuario = { nombre: 'Ana Pérez', email: 'ana@correo.com' };

const evento = {
  nombre: 'Concierto de Rock',
  // 03:00 UTC del 21 de diciembre es todavía el 20 de diciembre en Costa Rica
  fecha: new Date('2026-12-21T03:00:00Z'),
  ubicacion: { direccion: 'Parque Central', ciudad: 'San José' },
};

const ultimoCorreoEnviado = () => mockEnviar.mock.calls.at(-1)[0];

beforeEach(() => {
  mockEnviar.mockReset().mockResolvedValue({ data: { id: 'correo-1' }, error: null });
  jest.spyOn(console, 'error').mockImplementation(() => {});
  jest.spyOn(console, 'log').mockImplementation(() => {});
});

afterEach(() => jest.restoreAllMocks());

describe('correo de verificación', () => {
  it('se envía al usuario con un enlace al frontend que lleva el token', async () => {
    await correoService.enviarCorreoVerificacion({ usuario, token: 'abc 123' });

    const correo = ultimoCorreoEnviado();
    expect(correo.to).toBe('ana@correo.com');
    expect(correo.from).toBe(entorno.correoRemitente);
    expect(correo.subject).toBe('Verifica tu correo electrónico');
    expect(correo.html).toContain('https://eventhub.test/verify-email?token=abc%20123');
    expect(correo.text).toContain('https://eventhub.test/verify-email?token=abc%20123');
    expect(correo.text).toContain('24 horas');
  });
});

describe('correo de recuperación de contraseña', () => {
  it('lleva el enlace de restablecimiento, su vigencia y el aviso de ignorarlo', async () => {
    await correoService.enviarCorreoRecuperacion({ usuario, token: 'tok' });

    const correo = ultimoCorreoEnviado();
    expect(correo.subject).toBe('Restablece tu contraseña');
    expect(correo.text).toContain('https://eventhub.test/reset-password?token=tok');
    expect(correo.text).toContain('1 hora');
    expect(correo.text).toContain('ignora este mensaje');
  });
});

describe('correos de reservación', () => {
  it('la confirmación incluye el evento, la fecha en hora de Costa Rica y el código de la entrada', async () => {
    await correoService.enviarCorreoReservaConfirmada({ usuario, evento, entrada: { codigo: 'COD-123' } });

    const correo = ultimoCorreoEnviado();
    expect(correo.subject).toBe('Reservación confirmada: Concierto de Rock');
    expect(correo.text).toContain('20 de diciembre de 2026');
    expect(correo.text).toContain('Parque Central, San José');
    expect(correo.text).toContain('COD-123');
    expect(correo.html).toContain('COD-123');
  });

  it('la cancelación avisa que la entrada deja de ser válida', async () => {
    await correoService.enviarCorreoReservaCancelada({ usuario, evento });

    const correo = ultimoCorreoEnviado();
    expect(correo.subject).toBe('Reservación cancelada: Concierto de Rock');
    expect(correo.text).toContain('ya no es válida');
  });

  it('el recordatorio menciona el evento próximo', async () => {
    await correoService.enviarCorreoRecordatorio({ usuario, evento });

    const correo = ultimoCorreoEnviado();
    expect(correo.subject).toBe('Recordatorio: Concierto de Rock es pronto');
    expect(correo.text).toContain('Concierto de Rock');
  });
});

describe('seguridad y errores', () => {
  it('escapa el HTML de los datos del usuario y del evento', async () => {
    const usuarioMalicioso = { nombre: '<script>alert(1)</script>', email: 'ana@correo.com' };
    const eventoMalicioso = { ...evento, nombre: '<img src=x onerror=alert(1)>' };

    await correoService.enviarCorreoReservaConfirmada({
      usuario: usuarioMalicioso,
      evento: eventoMalicioso,
      entrada: { codigo: 'X' },
    });

    const { html } = ultimoCorreoEnviado();
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;script&gt;');
  });

  it('lanza un error de la API en español si el proveedor rechaza el envío', async () => {
    mockEnviar.mockResolvedValue({ data: null, error: { message: 'dominio no verificado' } });

    await expect(correoService.enviarCorreoVerificacion({ usuario, token: 't' })).rejects.toMatchObject({
      esErrorApi: true,
      estado: 502,
      codigo: 'ERROR_ENVIO_CORREO',
      message: 'No se pudo enviar el correo. Intenta de nuevo más tarde',
    });
  });

  it('sin API key no llama al proveedor y muestra el correo en consola', async () => {
    const claveOriginal = entorno.resendApiKey;
    entorno.resendApiKey = undefined;

    await correoService.enviarCorreoVerificacion({ usuario, token: 't' });

    entorno.resendApiKey = claveOriginal;
    expect(mockEnviar).not.toHaveBeenCalled();
    expect(console.log).toHaveBeenCalledWith(expect.stringContaining('[Correo simulado] Para: ana@correo.com'));
  });
});
