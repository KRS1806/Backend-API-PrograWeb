/**
 * @openapi
 * /events/{id}/comments:
 *   get:
 *     tags: [Comentarios]
 *     summary: Comentarios de un evento con el promedio de calificaciones (público)
 *     parameters:
 *       - { $ref: '#/components/parameters/Id' }
 *       - { $ref: '#/components/parameters/Pagina' }
 *       - { $ref: '#/components/parameters/Limite' }
 *     responses:
 *       200:
 *         description: Comentarios del más reciente al más antiguo
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 exito: { type: boolean }
 *                 datos: { type: array, items: { $ref: '#/components/schemas/Comentario' } }
 *                 paginacion: { $ref: '#/components/schemas/Paginacion' }
 *                 resumen:
 *                   type: object
 *                   properties:
 *                     promedio: { type: number, nullable: true, description: Promedio con un decimal; null si no hay comentarios }
 *                     total: { type: integer }
 *       400: { $ref: '#/components/responses/SolicitudInvalida' }
 *       404: { $ref: '#/components/responses/NoEncontrado' }
 *   post:
 *     tags: [Comentarios]
 *     summary: Comenta y califica un evento
 *     description: Requiere una reservación confirmada y que el evento ya haya ocurrido. Un comentario por persona y evento.
 *     security: [{ bearerAuth: [] }]
 *     parameters: [{ $ref: '#/components/parameters/Id' }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [calificacion]
 *             properties:
 *               calificacion: { type: integer, minimum: 1, maximum: 5 }
 *               texto: { type: string, maxLength: 1000 }
 *     responses:
 *       201:
 *         description: Comentario creado
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 exito: { type: boolean }
 *                 datos: { type: object, properties: { comentario: { $ref: '#/components/schemas/Comentario' } } }
 *       400: { $ref: '#/components/responses/SolicitudInvalida' }
 *       401: { $ref: '#/components/responses/NoAutenticado' }
 *       403: { $ref: '#/components/responses/Prohibido' }
 *       404: { $ref: '#/components/responses/NoEncontrado' }
 *       409: { $ref: '#/components/responses/Conflicto' }
 * /comments/{id}:
 *   patch:
 *     tags: [Comentarios]
 *     summary: Edita un comentario propio
 *     security: [{ bearerAuth: [] }]
 *     parameters: [{ $ref: '#/components/parameters/Id' }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               calificacion: { type: integer, minimum: 1, maximum: 5 }
 *               texto: { type: string, maxLength: 1000 }
 *     responses:
 *       200:
 *         description: Comentario actualizado
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 exito: { type: boolean }
 *                 datos: { type: object, properties: { comentario: { $ref: '#/components/schemas/Comentario' } } }
 *       400: { $ref: '#/components/responses/SolicitudInvalida' }
 *       401: { $ref: '#/components/responses/NoAutenticado' }
 *       403: { $ref: '#/components/responses/Prohibido' }
 *       404: { $ref: '#/components/responses/NoEncontrado' }
 *   delete:
 *     tags: [Comentarios]
 *     summary: Elimina un comentario (su autor, o cualquier comentario si eres administrador)
 *     security: [{ bearerAuth: [] }]
 *     parameters: [{ $ref: '#/components/parameters/Id' }]
 *     responses:
 *       200: { description: Comentario eliminado, content: { application/json: { schema: { $ref: '#/components/schemas/Mensaje' } } } }
 *       401: { $ref: '#/components/responses/NoAutenticado' }
 *       403: { $ref: '#/components/responses/Prohibido' }
 *       404: { $ref: '#/components/responses/NoEncontrado' }
 */
