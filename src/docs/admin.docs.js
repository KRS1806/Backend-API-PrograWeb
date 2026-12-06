/**
 * @openapi
 * /admin/events:
 *   get:
 *     tags: [Administración]
 *     summary: Eventos de cualquier estado y fecha (solo administrador)
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { name: status, in: query, schema: { type: string, enum: [borrador, publicado, cancelado, finalizado] } }
 *       - { name: organizer, in: query, schema: { type: string }, description: Identificador del organizador }
 *       - { name: category, in: query, schema: { type: string } }
 *       - { name: city, in: query, schema: { type: string } }
 *       - { name: from, in: query, schema: { type: string, format: date-time } }
 *       - { name: to, in: query, schema: { type: string, format: date-time } }
 *       - { name: search, in: query, schema: { type: string } }
 *       - { name: sort, in: query, schema: { type: string, enum: [date, -date, price, -price, name, -name], default: -date } }
 *       - { $ref: '#/components/parameters/Pagina' }
 *       - { $ref: '#/components/parameters/Limite' }
 *     responses:
 *       200:
 *         description: Eventos
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 exito: { type: boolean }
 *                 datos: { type: array, items: { $ref: '#/components/schemas/Evento' } }
 *                 paginacion: { $ref: '#/components/schemas/Paginacion' }
 *       400: { $ref: '#/components/responses/SolicitudInvalida' }
 *       401: { $ref: '#/components/responses/NoAutenticado' }
 *       403: { $ref: '#/components/responses/Prohibido' }
 * /admin/reservations:
 *   get:
 *     tags: [Administración]
 *     summary: Todas las reservaciones (solo administrador)
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { name: status, in: query, schema: { type: string, enum: [confirmada, cancelada] } }
 *       - { name: event, in: query, schema: { type: string }, description: Identificador del evento }
 *       - { name: user, in: query, schema: { type: string }, description: Identificador del usuario }
 *       - { $ref: '#/components/parameters/Pagina' }
 *       - { $ref: '#/components/parameters/Limite' }
 *     responses:
 *       200:
 *         description: Reservaciones con evento y asistente
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 exito: { type: boolean }
 *                 datos:
 *                   type: array
 *                   items:
 *                     allOf:
 *                       - { $ref: '#/components/schemas/Reservacion' }
 *                       - { type: object, properties: { asistente: { $ref: '#/components/schemas/Asistente' } } }
 *                 paginacion: { $ref: '#/components/schemas/Paginacion' }
 *       400: { $ref: '#/components/responses/SolicitudInvalida' }
 *       401: { $ref: '#/components/responses/NoAutenticado' }
 *       403: { $ref: '#/components/responses/Prohibido' }
 * /admin/comments:
 *   get:
 *     tags: [Administración]
 *     summary: Todos los comentarios, para moderarlos (solo administrador)
 *     description: Para eliminar uno se usa `DELETE /comments/{id}`.
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { name: event, in: query, schema: { type: string } }
 *       - { name: user, in: query, schema: { type: string } }
 *       - { $ref: '#/components/parameters/Pagina' }
 *       - { $ref: '#/components/parameters/Limite' }
 *     responses:
 *       200:
 *         description: Comentarios con su evento
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 exito: { type: boolean }
 *                 datos:
 *                   type: array
 *                   items:
 *                     allOf:
 *                       - { $ref: '#/components/schemas/Comentario' }
 *                       - { type: object, properties: { evento: { type: object, properties: { id: { type: string }, nombre: { type: string } } } } }
 *                 paginacion: { $ref: '#/components/schemas/Paginacion' }
 *       400: { $ref: '#/components/responses/SolicitudInvalida' }
 *       401: { $ref: '#/components/responses/NoAutenticado' }
 *       403: { $ref: '#/components/responses/Prohibido' }
 */
