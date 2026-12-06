/**
 * @openapi
 * /dashboard/organizer:
 *   get:
 *     tags: [Dashboard]
 *     summary: Estadísticas de los eventos propios (organizador o administrador)
 *     description: >
 *       La ocupación se calcula sobre los eventos activos (publicados que aún no ocurren);
 *       las reservaciones, sobre todos los eventos propios.
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Dashboard del organizador
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 exito: { type: boolean }
 *                 datos:
 *                   type: object
 *                   properties:
 *                     resumen:
 *                       type: object
 *                       properties:
 *                         eventosCreados: { type: integer }
 *                         eventosActivos: { type: integer }
 *                         eventosPorEstado: { type: object, additionalProperties: { type: integer } }
 *                         reservaciones: { type: object, properties: { confirmadas: { type: integer }, canceladas: { type: integer } } }
 *                         ocupacion:
 *                           type: object
 *                           properties:
 *                             capacidadTotal: { type: integer }
 *                             espaciosDisponibles: { type: integer }
 *                             espaciosOcupados: { type: integer }
 *                             porcentaje: { type: number }
 *                     eventosProximos:
 *                       type: array
 *                       description: Los 5 eventos activos más cercanos
 *                       items:
 *                         type: object
 *                         properties:
 *                           id: { type: string }
 *                           nombre: { type: string }
 *                           fecha: { type: string, format: date-time }
 *                           capacidadMaxima: { type: integer }
 *                           espaciosDisponibles: { type: integer }
 *                           reservaciones: { type: integer }
 *                           porcentajeOcupacion: { type: number }
 *                     reservacionesPorDia:
 *                       type: array
 *                       description: Reservaciones creadas en los últimos 30 días, por día (hora de Costa Rica)
 *                       items: { type: object, properties: { fecha: { type: string, example: '2026-12-05' }, total: { type: integer } } }
 *       401: { $ref: '#/components/responses/NoAutenticado' }
 *       403: { $ref: '#/components/responses/Prohibido' }
 * /dashboard/admin:
 *   get:
 *     tags: [Dashboard]
 *     summary: Estadísticas generales del sistema (solo administrador)
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Dashboard administrativo
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 exito: { type: boolean }
 *                 datos:
 *                   type: object
 *                   properties:
 *                     resumen:
 *                       type: object
 *                       properties:
 *                         usuarios:
 *                           type: object
 *                           properties:
 *                             total: { type: integer }
 *                             porRol: { type: object, additionalProperties: { type: integer } }
 *                             porEstado: { type: object, additionalProperties: { type: integer } }
 *                         eventos:
 *                           type: object
 *                           properties:
 *                             total: { type: integer }
 *                             activos: { type: integer }
 *                             porEstado: { type: object, additionalProperties: { type: integer } }
 *                             ocupacion: { type: object, additionalProperties: { type: number } }
 *                         reservaciones:
 *                           type: object
 *                           properties: { total: { type: integer }, confirmadas: { type: integer }, canceladas: { type: integer } }
 *                         entradas: { type: object, additionalProperties: { type: integer } }
 *                         comentarios:
 *                           type: object
 *                           properties: { total: { type: integer }, promedioCalificacion: { type: number, nullable: true } }
 *                         categorias: { type: integer }
 *                     eventosMasReservados:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           id: { type: string }
 *                           nombre: { type: string }
 *                           fecha: { type: string, format: date-time }
 *                           reservaciones: { type: integer }
 *                     reservacionesPorDia:
 *                       type: array
 *                       items: { type: object, properties: { fecha: { type: string }, total: { type: integer } } }
 *       401: { $ref: '#/components/responses/NoAutenticado' }
 *       403: { $ref: '#/components/responses/Prohibido' }
 */
