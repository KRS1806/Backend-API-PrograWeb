/**
 * @openapi
 * /uploads/presign:
 *   post:
 *     tags: [Archivos]
 *     summary: Genera una URL prefirmada para subir una imagen de evento a S3 (organizador o administrador)
 *     description: >
 *       El cliente debe hacer un PUT del archivo a la URL devuelta, con el mismo Content-Type y Content-Length
 *       indicados aquí. La URL expira en 5 minutos. Luego se envía solo la `clave` al crear o editar el evento.
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [tipoContenido, tamano]
 *             properties:
 *               tipoContenido: { type: string, enum: [image/jpeg, image/png, image/webp] }
 *               tamano: { type: integer, minimum: 1, maximum: 5242880, description: Tamaño del archivo en bytes }
 *     responses:
 *       200:
 *         description: URL de subida
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 exito: { type: boolean }
 *                 datos: { $ref: '#/components/schemas/UrlPrefirmada' }
 *       400: { $ref: '#/components/responses/SolicitudInvalida' }
 *       401: { $ref: '#/components/responses/NoAutenticado' }
 *       403: { $ref: '#/components/responses/Prohibido' }
 * /uploads/url:
 *   get:
 *     tags: [Archivos]
 *     summary: Genera una URL prefirmada de lectura para un archivo de S3
 *     description: Las claves `reportes/...` solo pueden consultarlas organizadores y administradores. La URL expira en 15 minutos.
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: query
 *         name: clave
 *         required: true
 *         schema: { type: string, example: eventos/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed.jpg }
 *     responses:
 *       200:
 *         description: URL de lectura
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 exito: { type: boolean }
 *                 datos: { $ref: '#/components/schemas/UrlPrefirmada' }
 *       400: { $ref: '#/components/responses/SolicitudInvalida' }
 *       401: { $ref: '#/components/responses/NoAutenticado' }
 *       403: { $ref: '#/components/responses/Prohibido' }
 */
