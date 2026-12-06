/**
 * @openapi
 * /tickets:
 *   get:
 *     tags: [Entradas]
 *     summary: Mis entradas
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { name: status, in: query, schema: { type: string, enum: [valida, usada, anulada] } }
 *       - { $ref: '#/components/parameters/Pagina' }
 *       - { $ref: '#/components/parameters/Limite' }
 *     responses:
 *       200:
 *         description: Entradas sin la imagen QR (se obtiene en el detalle)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 exito: { type: boolean }
 *                 datos: { type: array, items: { $ref: '#/components/schemas/Entrada' } }
 *                 paginacion: { $ref: '#/components/schemas/Paginacion' }
 *       400: { $ref: '#/components/responses/SolicitudInvalida' }
 *       401: { $ref: '#/components/responses/NoAutenticado' }
 * /tickets/{id}:
 *   get:
 *     tags: [Entradas]
 *     summary: Detalle de una entrada propia con su imagen QR firmada
 *     security: [{ bearerAuth: [] }]
 *     parameters: [{ $ref: '#/components/parameters/Id' }]
 *     responses:
 *       200:
 *         description: Entrada. El QR solo viene si la entrada está válida.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 exito: { type: boolean }
 *                 datos: { type: object, properties: { entrada: { $ref: '#/components/schemas/Entrada' } } }
 *       401: { $ref: '#/components/responses/NoAutenticado' }
 *       404: { $ref: '#/components/responses/NoEncontrado' }
 * /tickets/validate:
 *   post:
 *     tags: [Entradas]
 *     summary: Valida una entrada en la puerta y la marca como usada (organizador del evento o administrador)
 *     description: Una entrada no puede usarse dos veces, ni con peticiones simultáneas.
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [codigo]
 *             properties:
 *               codigo: { type: string, description: Contenido leído del código QR }
 *     responses:
 *       200:
 *         description: Entrada validada
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 exito: { type: boolean }
 *                 datos: { type: object, properties: { entrada: { $ref: '#/components/schemas/Entrada' } } }
 *       400: { $ref: '#/components/responses/SolicitudInvalida' }
 *       401: { $ref: '#/components/responses/NoAutenticado' }
 *       403: { $ref: '#/components/responses/Prohibido' }
 *       404: { $ref: '#/components/responses/NoEncontrado' }
 *       409: { $ref: '#/components/responses/Conflicto' }
 */
