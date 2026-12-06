/**
 * @openapi
 * /users:
 *   get:
 *     tags: [Usuarios]
 *     summary: Lista usuarios (solo administrador)
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { name: role, in: query, schema: { type: string, enum: [administrador, organizador, asistente] } }
 *       - { name: status, in: query, schema: { type: string, enum: [activo, suspendido] } }
 *       - { name: search, in: query, schema: { type: string }, description: Busca por nombre o correo }
 *       - { $ref: '#/components/parameters/Pagina' }
 *       - { $ref: '#/components/parameters/Limite' }
 *     responses:
 *       200:
 *         description: Usuarios del más reciente al más antiguo
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 exito: { type: boolean }
 *                 datos: { type: array, items: { $ref: '#/components/schemas/Usuario' } }
 *                 paginacion: { $ref: '#/components/schemas/Paginacion' }
 *       400: { $ref: '#/components/responses/SolicitudInvalida' }
 *       401: { $ref: '#/components/responses/NoAutenticado' }
 *       403: { $ref: '#/components/responses/Prohibido' }
 * /users/{id}:
 *   get:
 *     tags: [Usuarios]
 *     summary: Obtiene un usuario (solo administrador)
 *     security: [{ bearerAuth: [] }]
 *     parameters: [{ $ref: '#/components/parameters/Id' }]
 *     responses:
 *       200:
 *         description: Usuario
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 exito: { type: boolean }
 *                 datos: { type: object, properties: { usuario: { $ref: '#/components/schemas/Usuario' } } }
 *       401: { $ref: '#/components/responses/NoAutenticado' }
 *       403: { $ref: '#/components/responses/Prohibido' }
 *       404: { $ref: '#/components/responses/NoEncontrado' }
 * /users/{id}/role:
 *   patch:
 *     tags: [Usuarios]
 *     summary: Cambia el rol de un usuario (solo administrador; no el propio)
 *     security: [{ bearerAuth: [] }]
 *     parameters: [{ $ref: '#/components/parameters/Id' }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [rol]
 *             properties:
 *               rol: { type: string, enum: [administrador, organizador, asistente] }
 *     responses:
 *       200:
 *         description: Usuario actualizado
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 exito: { type: boolean }
 *                 datos: { type: object, properties: { usuario: { $ref: '#/components/schemas/Usuario' } } }
 *       400: { $ref: '#/components/responses/SolicitudInvalida' }
 *       401: { $ref: '#/components/responses/NoAutenticado' }
 *       403: { $ref: '#/components/responses/Prohibido' }
 *       404: { $ref: '#/components/responses/NoEncontrado' }
 * /users/{id}/status:
 *   patch:
 *     tags: [Usuarios]
 *     summary: Activa o suspende a un usuario (solo administrador; no el propio)
 *     description: Al suspender se cierran todas sus sesiones y se bloquea su acceso de inmediato.
 *     security: [{ bearerAuth: [] }]
 *     parameters: [{ $ref: '#/components/parameters/Id' }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [estado]
 *             properties:
 *               estado: { type: string, enum: [activo, suspendido] }
 *     responses:
 *       200:
 *         description: Usuario actualizado
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 exito: { type: boolean }
 *                 datos: { type: object, properties: { usuario: { $ref: '#/components/schemas/Usuario' } } }
 *       400: { $ref: '#/components/responses/SolicitudInvalida' }
 *       401: { $ref: '#/components/responses/NoAutenticado' }
 *       403: { $ref: '#/components/responses/Prohibido' }
 *       404: { $ref: '#/components/responses/NoEncontrado' }
 */
