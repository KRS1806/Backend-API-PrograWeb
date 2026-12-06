/**
 * @openapi
 * /health:
 *   get:
 *     tags: [Salud]
 *     summary: Estado de la API y de la base de datos
 *     responses:
 *       200:
 *         description: La API está activa
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 exito: { type: boolean }
 *                 datos:
 *                   type: object
 *                   properties:
 *                     estado: { type: string, example: activo }
 *                     baseDatos: { type: string, enum: [conectada, desconectada] }
 */
