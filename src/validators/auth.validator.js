const { z } = require('zod');

const MAXIMO_BYTES_BCRYPT = 72;

const email = z
  .string({ error: 'El correo electrónico es obligatorio' })
  .trim()
  .toLowerCase()
  .pipe(z.email('El correo electrónico no es válido'));

const contrasenaNueva = z
  .string({ error: 'La contraseña es obligatoria' })
  .min(8, 'La contraseña debe tener al menos 8 caracteres')
  .refine((valor) => Buffer.byteLength(valor) <= MAXIMO_BYTES_BCRYPT, 'La contraseña es demasiado larga')
  .refine((valor) => /[A-Za-z]/.test(valor) && /\d/.test(valor), 'La contraseña debe incluir letras y números');

const esquemaRegistro = z.object({
  nombre: z
    .string({ error: 'El nombre es obligatorio' })
    .trim()
    .min(2, 'El nombre debe tener al menos 2 caracteres')
    .max(100, 'El nombre no puede superar los 100 caracteres'),
  email,
  contrasena: contrasenaNueva,
});

const esquemaInicioSesion = z.object({
  email,
  contrasena: z.string({ error: 'La contraseña es obligatoria' }).min(1, 'La contraseña es obligatoria'),
});

const token = z.string({ error: 'El token es obligatorio' }).min(1, 'El token es obligatorio');

const esquemaVerificarCorreo = z.object({ token });

const esquemaReenviarVerificacion = z.object({ email });

const esquemaSolicitarRecuperacion = z.object({ email });

const esquemaRestablecerContrasena = z.object({ token, contrasena: contrasenaNueva });

const esquemaGoogle = z.object({
  credential: z.string({ error: 'La credencial de Google es obligatoria' }).min(1, 'La credencial de Google es obligatoria'),
});

module.exports = {
  esquemaRegistro,
  esquemaGoogle,
  esquemaInicioSesion,
  esquemaVerificarCorreo,
  esquemaReenviarVerificacion,
  esquemaSolicitarRecuperacion,
  esquemaRestablecerContrasena,
  contrasenaNueva,
  email,
  token,
};
