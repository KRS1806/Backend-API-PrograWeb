/**
 * @openapi
 * /reports:
 *   post:
 *     tags: [Reportes]
 *     summary: Genera un reporte PDF o CSV de los eventos del organizador (organizador o administrador)
 *     description: >
 *       Invoca la función serverless de reportes a través de API Gateway. El reporte incluye, por evento, la capacidad,
 *       las reservaciones, el porcentaje de ocupación y la calificación promedio. Devuelve una URL firmada de descarga
 *       que expira en 15 minutos. El organizador solo puede pedir sus propios reportes; el administrador puede indicar
 *       `organizadorId`. Si el servicio de reportes falla responde 502.
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               formato: { type: string, enum: [pdf, csv], default: pdf }
 *               organizadorId: { type: string, description: Solo para administradores, example: 665f1c2e8a1b2c3d4e5f6a7b }
 *     responses:
 *       200:
 *         description: Reporte generado
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 exito: { type: boolean }
 *                 datos:
 *                   allOf:
 *                     - $ref: '#/components/schemas/UrlPrefirmada'
 *                     - type: object
 *                       properties:
 *                         formato: { type: string, enum: [pdf, csv] }
 *                         eventos: { type: integer, description: Cantidad de eventos incluidos }
 *       400: { $ref: '#/components/responses/SolicitudInvalida' }
 *       401: { $ref: '#/components/responses/NoAutenticado' }
 *       403: { $ref: '#/components/responses/Prohibido' }
 *       502:
 *         description: El servicio de reportes no respondió o falló.
 *         content: { application/json: { schema: { $ref: '#/components/schemas/Error' } } }
 */
