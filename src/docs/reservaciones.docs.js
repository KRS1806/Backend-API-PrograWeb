/**
 * @openapi
 * /reservations:
 *   post:
 *     tags: [Reservaciones]
 *     summary: Reserva un espacio en un evento
 *     description: >
 *       La reservación descuenta el espacio de forma atómica, por lo que dos personas no pueden quedarse con el último espacio.
 *       Genera la entrada digital y envía el correo de confirmación.
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [evento]
 *             properties:
 *               evento: { type: string, description: Identificador del evento }
 *     responses:
 *       201:
 *         description: Reservación confirmada
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 exito: { type: boolean }
 *                 datos:
 *                   type: object
 *                   properties:
 *                     reservacion: { $ref: '#/components/schemas/Reservacion' }
 *                     entrada: { type: object, properties: { id: { type: string }, codigo: { type: string } } }
 *       400: { $ref: '#/components/responses/SolicitudInvalida' }
 *       401: { $ref: '#/components/responses/NoAutenticado' }
 *       404: { $ref: '#/components/responses/NoEncontrado' }
 *       409: { $ref: '#/components/responses/Conflicto' }
 *   get:
 *     tags: [Reservaciones]
 *     summary: Mi historial de reservaciones (incluye las canceladas)
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { name: status, in: query, schema: { type: string, enum: [confirmada, cancelada] } }
 *       - { $ref: '#/components/parameters/Pagina' }
 *       - { $ref: '#/components/parameters/Limite' }
 *     responses:
 *       200:
 *         description: Reservaciones del más reciente al más antiguo
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 exito: { type: boolean }
 *                 datos: { type: array, items: { $ref: '#/components/schemas/Reservacion' } }
 *                 paginacion: { $ref: '#/components/schemas/Paginacion' }
 *       400: { $ref: '#/components/responses/SolicitudInvalida' }
 *       401: { $ref: '#/components/responses/NoAutenticado' }
 * /reservations/{id}:
 *   get:
 *     tags: [Reservaciones]
 *     summary: Obtiene una reservación propia (la ajena responde 404)
 *     security: [{ bearerAuth: [] }]
 *     parameters: [{ $ref: '#/components/parameters/Id' }]
 *     responses:
 *       200:
 *         description: Reservación
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 exito: { type: boolean }
 *                 datos: { type: object, properties: { reservacion: { $ref: '#/components/schemas/Reservacion' } } }
 *       401: { $ref: '#/components/responses/NoAutenticado' }
 *       404: { $ref: '#/components/responses/NoEncontrado' }
 * /reservations/{id}/cancel:
 *   post:
 *     tags: [Reservaciones]
 *     summary: Cancela una reservación propia hasta 24 horas antes del evento
 *     description: Devuelve el espacio una sola vez aunque se cancele varias veces, anula la entrada y avisa por correo.
 *     security: [{ bearerAuth: [] }]
 *     parameters: [{ $ref: '#/components/parameters/Id' }]
 *     responses:
 *       200:
 *         description: Reservación cancelada
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 exito: { type: boolean }
 *                 datos: { type: object, properties: { reservacion: { $ref: '#/components/schemas/Reservacion' } } }
 *       401: { $ref: '#/components/responses/NoAutenticado' }
 *       404: { $ref: '#/components/responses/NoEncontrado' }
 *       409: { $ref: '#/components/responses/Conflicto' }
 */
