/**
 * @openapi
 * components:
 *   securitySchemes:
 *     bearerAuth:
 *       type: http
 *       scheme: bearer
 *       bearerFormat: JWT
 *       description: Token de acceso obtenido en login. Dura 15 minutos y se renueva con `POST /auth/renew`.
 *   parameters:
 *     Id:
 *       name: id
 *       in: path
 *       required: true
 *       schema: { type: string, example: 665f1c2e8a1b2c3d4e5f6a7b }
 *       description: Identificador de MongoDB (24 caracteres hexadecimales)
 *     Pagina:
 *       name: page
 *       in: query
 *       schema: { type: integer, minimum: 1, default: 1 }
 *     Limite:
 *       name: limit
 *       in: query
 *       schema: { type: integer, minimum: 1, maximum: 50, default: 10 }
 *   responses:
 *     SolicitudInvalida:
 *       description: Datos inválidos. `detalles` indica el origen, el campo y el mensaje de cada error.
 *       content: { application/json: { schema: { $ref: '#/components/schemas/Error' } } }
 *     NoAutenticado:
 *       description: Falta el token de acceso, o es inválido o expiró.
 *       content: { application/json: { schema: { $ref: '#/components/schemas/Error' } } }
 *     Prohibido:
 *       description: No tienes permisos para esta acción.
 *       content: { application/json: { schema: { $ref: '#/components/schemas/Error' } } }
 *     NoEncontrado:
 *       description: El recurso no existe.
 *       content: { application/json: { schema: { $ref: '#/components/schemas/Error' } } }
 *     Conflicto:
 *       description: La acción choca con el estado actual del recurso.
 *       content: { application/json: { schema: { $ref: '#/components/schemas/Error' } } }
 *     DemasiadasPeticiones:
 *       description: Se superó el límite de peticiones. Intenta de nuevo más tarde.
 *       content: { application/json: { schema: { $ref: '#/components/schemas/Error' } } }
 *   schemas:
 *     Error:
 *       type: object
 *       properties:
 *         exito: { type: boolean, example: false }
 *         error:
 *           type: object
 *           properties:
 *             codigo: { type: string, example: SOLICITUD_INVALIDA }
 *             mensaje: { type: string, example: Los datos enviados no son válidos }
 *             detalles:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   origen: { type: string, enum: [body, query, params] }
 *                   campo: { type: string }
 *                   mensaje: { type: string }
 *     Mensaje:
 *       type: object
 *       properties:
 *         exito: { type: boolean, example: true }
 *         datos:
 *           type: object
 *           properties:
 *             mensaje: { type: string }
 *     Paginacion:
 *       type: object
 *       properties:
 *         pagina: { type: integer }
 *         limite: { type: integer }
 *         total: { type: integer }
 *         totalPaginas: { type: integer }
 *     Usuario:
 *       type: object
 *       properties:
 *         id: { type: string }
 *         nombre: { type: string }
 *         email: { type: string, format: email }
 *         rol: { type: string, enum: [administrador, organizador, asistente] }
 *         estado: { type: string, enum: [activo, suspendido] }
 *         correoVerificado: { type: boolean }
 *         creadoEn: { type: string, format: date-time }
 *     UrlPrefirmada:
 *       type: object
 *       properties:
 *         url: { type: string }
 *         clave: { type: string, example: eventos/1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed.jpg }
 *         expiraEnSegundos: { type: integer }
 *     Categoria:
 *       type: object
 *       properties:
 *         id: { type: string }
 *         nombre: { type: string }
 *         descripcion: { type: string }
 *     EventoResumen:
 *       type: object
 *       properties:
 *         id: { type: string }
 *         nombre: { type: string }
 *         fecha: { type: string, format: date-time }
 *         ubicacion: { $ref: '#/components/schemas/Ubicacion' }
 *         estado: { type: string, enum: [borrador, publicado, cancelado, finalizado] }
 *     Ubicacion:
 *       type: object
 *       properties:
 *         direccion: { type: string }
 *         ciudad: { type: string }
 *     Evento:
 *       type: object
 *       properties:
 *         id: { type: string }
 *         nombre: { type: string }
 *         descripcion: { type: string }
 *         categoria: { type: object, properties: { id: { type: string }, nombre: { type: string } } }
 *         ubicacion: { $ref: '#/components/schemas/Ubicacion' }
 *         fecha: { type: string, format: date-time }
 *         capacidadMaxima: { type: integer }
 *         espaciosDisponibles: { type: integer }
 *         precio: { type: number, description: Informativo; 0 es gratuito }
 *         estado: { type: string, enum: [borrador, publicado, cancelado, finalizado] }
 *         imagenClave: { type: string, nullable: true, example: eventos/3f2b8c1a-9d4e-4f6a-8b7c-1e2d3f4a5b6c.jpg }
 *         imagenUrl: { type: string, nullable: true, description: URL firmada de lectura (vence en 15 minutos) }
 *         organizador: { type: object, properties: { id: { type: string }, nombre: { type: string } } }
 *         creadoEn: { type: string, format: date-time }
 *     Asistente:
 *       type: object
 *       properties:
 *         id: { type: string }
 *         nombre: { type: string }
 *         email: { type: string, format: email }
 *     Reservacion:
 *       type: object
 *       properties:
 *         id: { type: string }
 *         estado: { type: string, enum: [confirmada, cancelada] }
 *         evento: { $ref: '#/components/schemas/EventoResumen' }
 *         creadaEn: { type: string, format: date-time }
 *         canceladaEn: { type: string, format: date-time }
 *     Entrada:
 *       type: object
 *       properties:
 *         id: { type: string }
 *         codigo: { type: string, format: uuid }
 *         estado: { type: string, enum: [valida, usada, anulada] }
 *         evento: { $ref: '#/components/schemas/EventoResumen' }
 *         asistente: { type: object, properties: { nombre: { type: string }, email: { type: string } } }
 *         reservadaEn: { type: string, format: date-time }
 *         usadaEn: { type: string, format: date-time }
 *         qr: { type: string, description: 'Imagen PNG en base64 (data URL). Solo en el detalle de una entrada válida.' }
 *     Comentario:
 *       type: object
 *       properties:
 *         id: { type: string }
 *         calificacion: { type: integer, minimum: 1, maximum: 5 }
 *         texto: { type: string }
 *         autor: { type: object, properties: { id: { type: string }, nombre: { type: string } } }
 *         creadoEn: { type: string, format: date-time }
 *         actualizadoEn: { type: string, format: date-time }
 *     SesionIniciada:
 *       type: object
 *       properties:
 *         exito: { type: boolean, example: true }
 *         datos:
 *           type: object
 *           properties:
 *             usuario: { $ref: '#/components/schemas/Usuario' }
 *             tokenAcceso: { type: string }
 */
