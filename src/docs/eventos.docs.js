/**
 * @openapi
 * /events:
 *   get:
 *     tags: [Eventos]
 *     summary: Lista pública de eventos publicados que aún no ocurren
 *     parameters:
 *       - { name: category, in: query, schema: { type: string }, description: Identificador de la categoría }
 *       - { name: city, in: query, schema: { type: string }, description: Búsqueda parcial por ciudad }
 *       - { name: from, in: query, schema: { type: string, format: date-time }, description: Eventos desde esta fecha }
 *       - { name: to, in: query, schema: { type: string, format: date-time }, description: Eventos hasta esta fecha }
 *       - { name: search, in: query, schema: { type: string }, description: Busca en nombre y descripción }
 *       - { name: sort, in: query, schema: { type: string, enum: [date, -date, price, -price, name, -name], default: date } }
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
 *   post:
 *     tags: [Eventos]
 *     summary: Crea un evento en borrador (organizador o administrador)
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [nombre, descripcion, categoria, ubicacion, fecha, capacidadMaxima]
 *             properties:
 *               nombre: { type: string, minLength: 3, maxLength: 150 }
 *               descripcion: { type: string, minLength: 10, maxLength: 3000 }
 *               categoria: { type: string, description: Identificador de una categoría existente }
 *               ubicacion: { $ref: '#/components/schemas/Ubicacion' }
 *               fecha: { type: string, format: date-time, description: Debe ser futura }
 *               capacidadMaxima: { type: integer, minimum: 1, maximum: 100000 }
 *               precio: { type: number, minimum: 0, default: 0 }
 *               imagenClave: { type: string, description: Clave devuelta por POST /api/uploads/presign (eventos/<uuid>.jpg|png|webp) }
 *     responses:
 *       201:
 *         description: Evento creado. El organizador sale de la sesión.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 exito: { type: boolean }
 *                 datos: { type: object, properties: { evento: { $ref: '#/components/schemas/Evento' } } }
 *       400: { $ref: '#/components/responses/SolicitudInvalida' }
 *       401: { $ref: '#/components/responses/NoAutenticado' }
 *       403: { $ref: '#/components/responses/Prohibido' }
 * /events/mine:
 *   get:
 *     tags: [Eventos]
 *     summary: Eventos propios de cualquier estado (organizador o administrador)
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { name: status, in: query, schema: { type: string, enum: [borrador, publicado, cancelado, finalizado] } }
 *       - { name: sort, in: query, schema: { type: string, enum: [date, -date, price, -price, name, -name], default: -date } }
 *       - { $ref: '#/components/parameters/Pagina' }
 *       - { $ref: '#/components/parameters/Limite' }
 *     responses:
 *       200:
 *         description: Eventos propios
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
 * /events/{id}:
 *   get:
 *     tags: [Eventos]
 *     summary: Detalle de un evento
 *     description: Un borrador solo lo ven su organizador y el administrador (con token); para el resto responde 404.
 *     security: [{}, { bearerAuth: [] }]
 *     parameters: [{ $ref: '#/components/parameters/Id' }]
 *     responses:
 *       200:
 *         description: Evento
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 exito: { type: boolean }
 *                 datos: { type: object, properties: { evento: { $ref: '#/components/schemas/Evento' } } }
 *       400: { $ref: '#/components/responses/SolicitudInvalida' }
 *       401: { $ref: '#/components/responses/NoAutenticado' }
 *       404: { $ref: '#/components/responses/NoEncontrado' }
 *   patch:
 *     tags: [Eventos]
 *     summary: Edita un evento en borrador o publicado (su organizador o el administrador)
 *     description: Al cambiar la capacidad se ajustan los espacios disponibles; no puede quedar por debajo de las reservaciones confirmadas.
 *     security: [{ bearerAuth: [] }]
 *     parameters: [{ $ref: '#/components/parameters/Id' }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               nombre: { type: string }
 *               descripcion: { type: string }
 *               categoria: { type: string }
 *               ubicacion: { $ref: '#/components/schemas/Ubicacion' }
 *               fecha: { type: string, format: date-time }
 *               capacidadMaxima: { type: integer }
 *               precio: { type: number }
 *               imagenClave: { type: string, nullable: true, description: Clave de /api/uploads/presign; null quita la imagen }
 *     responses:
 *       200:
 *         description: Evento actualizado
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 exito: { type: boolean }
 *                 datos: { type: object, properties: { evento: { $ref: '#/components/schemas/Evento' } } }
 *       400: { $ref: '#/components/responses/SolicitudInvalida' }
 *       401: { $ref: '#/components/responses/NoAutenticado' }
 *       403: { $ref: '#/components/responses/Prohibido' }
 *       404: { $ref: '#/components/responses/NoEncontrado' }
 *       409: { $ref: '#/components/responses/Conflicto' }
 * /events/{id}/publish:
 *   post:
 *     tags: [Eventos]
 *     summary: Publica un borrador con fecha futura
 *     security: [{ bearerAuth: [] }]
 *     parameters: [{ $ref: '#/components/parameters/Id' }]
 *     responses:
 *       200:
 *         description: Evento publicado
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 exito: { type: boolean }
 *                 datos: { type: object, properties: { evento: { $ref: '#/components/schemas/Evento' } } }
 *       401: { $ref: '#/components/responses/NoAutenticado' }
 *       403: { $ref: '#/components/responses/Prohibido' }
 *       404: { $ref: '#/components/responses/NoEncontrado' }
 *       409: { $ref: '#/components/responses/Conflicto' }
 * /events/{id}/cancel:
 *   post:
 *     tags: [Eventos]
 *     summary: Cancela un evento en borrador o publicado
 *     description: Cancela también todas sus reservaciones confirmadas, anula sus entradas y avisa por correo a cada asistente.
 *     security: [{ bearerAuth: [] }]
 *     parameters: [{ $ref: '#/components/parameters/Id' }]
 *     responses:
 *       200:
 *         description: Evento cancelado
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 exito: { type: boolean }
 *                 datos: { type: object, properties: { evento: { $ref: '#/components/schemas/Evento' } } }
 *       401: { $ref: '#/components/responses/NoAutenticado' }
 *       403: { $ref: '#/components/responses/Prohibido' }
 *       404: { $ref: '#/components/responses/NoEncontrado' }
 *       409: { $ref: '#/components/responses/Conflicto' }
 * /events/{id}/reservations:
 *   get:
 *     tags: [Eventos]
 *     summary: Reservaciones de un evento (su organizador o el administrador)
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { $ref: '#/components/parameters/Id' }
 *       - { name: status, in: query, schema: { type: string, enum: [confirmada, cancelada] } }
 *       - { $ref: '#/components/parameters/Pagina' }
 *       - { $ref: '#/components/parameters/Limite' }
 *     responses:
 *       200:
 *         description: Reservaciones con los datos del asistente
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 exito: { type: boolean }
 *                 datos:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id: { type: string }
 *                       estado: { type: string, enum: [confirmada, cancelada] }
 *                       asistente: { $ref: '#/components/schemas/Asistente' }
 *                       creadaEn: { type: string, format: date-time }
 *                       canceladaEn: { type: string, format: date-time }
 *                 paginacion: { $ref: '#/components/schemas/Paginacion' }
 *       400: { $ref: '#/components/responses/SolicitudInvalida' }
 *       401: { $ref: '#/components/responses/NoAutenticado' }
 *       403: { $ref: '#/components/responses/Prohibido' }
 *       404: { $ref: '#/components/responses/NoEncontrado' }
 */
