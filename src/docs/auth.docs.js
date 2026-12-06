/**
 * @openapi
 * /auth/register:
 *   post:
 *     tags: [Autenticación]
 *     summary: Registra una cuenta de asistente y envía el correo de verificación
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [nombre, email, contrasena]
 *             properties:
 *               nombre: { type: string, minLength: 2, maxLength: 100 }
 *               email: { type: string, format: email }
 *               contrasena: { type: string, minLength: 8, description: Debe incluir letras y números }
 *     responses:
 *       201:
 *         description: Cuenta creada
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 exito: { type: boolean }
 *                 datos: { type: object, properties: { usuario: { $ref: '#/components/schemas/Usuario' } } }
 *       400: { $ref: '#/components/responses/SolicitudInvalida' }
 *       409: { $ref: '#/components/responses/Conflicto' }
 *       429: { $ref: '#/components/responses/DemasiadasPeticiones' }
 * /auth/verify-email:
 *   post:
 *     tags: [Autenticación]
 *     summary: Verifica el correo con el token recibido por email (un solo uso)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [token]
 *             properties:
 *               token: { type: string }
 *     responses:
 *       200: { description: Correo verificado, content: { application/json: { schema: { $ref: '#/components/schemas/Mensaje' } } } }
 *       400: { $ref: '#/components/responses/SolicitudInvalida' }
 * /auth/resend-verification:
 *   post:
 *     tags: [Autenticación]
 *     summary: Reenvía el correo de verificación
 *     description: Responde igual exista o no la cuenta, para no revelar qué correos están registrados.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email]
 *             properties:
 *               email: { type: string, format: email }
 *     responses:
 *       200: { description: Solicitud recibida, content: { application/json: { schema: { $ref: '#/components/schemas/Mensaje' } } } }
 *       400: { $ref: '#/components/responses/SolicitudInvalida' }
 *       429: { $ref: '#/components/responses/DemasiadasPeticiones' }
 * /auth/forgot-password:
 *   post:
 *     tags: [Autenticación]
 *     summary: Envía por correo un enlace para restablecer la contraseña (vigencia de 1 hora)
 *     description: Responde igual exista o no la cuenta.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email]
 *             properties:
 *               email: { type: string, format: email }
 *     responses:
 *       200: { description: Solicitud recibida, content: { application/json: { schema: { $ref: '#/components/schemas/Mensaje' } } } }
 *       400: { $ref: '#/components/responses/SolicitudInvalida' }
 *       429: { $ref: '#/components/responses/DemasiadasPeticiones' }
 * /auth/reset-password:
 *   post:
 *     tags: [Autenticación]
 *     summary: Cambia la contraseña con el token del correo (un solo uso) y cierra todas las sesiones
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [token, contrasena]
 *             properties:
 *               token: { type: string }
 *               contrasena: { type: string, minLength: 8 }
 *     responses:
 *       200: { description: Contraseña actualizada, content: { application/json: { schema: { $ref: '#/components/schemas/Mensaje' } } } }
 *       400: { $ref: '#/components/responses/SolicitudInvalida' }
 *       429: { $ref: '#/components/responses/DemasiadasPeticiones' }
 * /auth/login:
 *   post:
 *     tags: [Autenticación]
 *     summary: Inicia sesión con correo y contraseña
 *     description: Entrega el token de acceso en el cuerpo y deja el token de refresco en una cookie `tokenRefresco` (httpOnly).
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, contrasena]
 *             properties:
 *               email: { type: string, format: email }
 *               contrasena: { type: string }
 *     responses:
 *       200: { description: Sesión iniciada, content: { application/json: { schema: { $ref: '#/components/schemas/SesionIniciada' } } } }
 *       400: { $ref: '#/components/responses/SolicitudInvalida' }
 *       401: { $ref: '#/components/responses/NoAutenticado' }
 *       403: { $ref: '#/components/responses/Prohibido' }
 *       429: { $ref: '#/components/responses/DemasiadasPeticiones' }
 * /auth/google:
 *   post:
 *     tags: [Autenticación]
 *     summary: Inicia sesión con Google
 *     description: El frontend obtiene la credencial (ID token) de Google y la envía aquí para que el backend la verifique.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [credential]
 *             properties:
 *               credential: { type: string }
 *     responses:
 *       200: { description: Sesión iniciada, content: { application/json: { schema: { $ref: '#/components/schemas/SesionIniciada' } } } }
 *       400: { $ref: '#/components/responses/SolicitudInvalida' }
 *       401: { $ref: '#/components/responses/NoAutenticado' }
 *       403: { $ref: '#/components/responses/Prohibido' }
 *       429: { $ref: '#/components/responses/DemasiadasPeticiones' }
 * /auth/renew:
 *   post:
 *     tags: [Autenticación]
 *     summary: Renueva la sesión con la cookie de refresco
 *     description: Rota el token de refresco. Si se reutiliza uno ya usado, se cierran todas las sesiones del usuario.
 *     responses:
 *       200: { description: Sesión renovada, content: { application/json: { schema: { $ref: '#/components/schemas/SesionIniciada' } } } }
 *       401: { $ref: '#/components/responses/NoAutenticado' }
 * /auth/logout:
 *   post:
 *     tags: [Autenticación]
 *     summary: Cierra la sesión y limpia la cookie de refresco
 *     responses:
 *       200: { description: Sesión cerrada, content: { application/json: { schema: { $ref: '#/components/schemas/Mensaje' } } } }
 * /auth/me:
 *   get:
 *     tags: [Autenticación]
 *     summary: Usuario de la sesión actual
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Usuario autenticado
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 exito: { type: boolean }
 *                 datos: { type: object, properties: { usuario: { $ref: '#/components/schemas/Usuario' } } }
 *       401: { $ref: '#/components/responses/NoAutenticado' }
 */
