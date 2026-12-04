const { z } = require('zod');
const { ROLES, ESTADOS_USUARIO } = require('../utils/constantes');
const { esquemaPaginacion } = require('../utils/paginacion');

const rol = z.enum(Object.values(ROLES), { error: 'El rol no es válido' });
const estado = z.enum(Object.values(ESTADOS_USUARIO), { error: 'El estado no es válido' });

const esquemaListarUsuarios = z
  .object({
    role: rol.optional(),
    status: estado.optional(),
    search: z.string().trim().min(1).max(100).optional(),
    ...esquemaPaginacion,
  })
  .transform(({ role, status, search, page, limit }) => ({
    rol: role,
    estado: status,
    busqueda: search,
    pagina: page,
    limite: limit,
  }));

const esquemaCambiarRol = z.object({ rol });

const esquemaCambiarEstado = z.object({ estado });

module.exports = { esquemaListarUsuarios, esquemaCambiarRol, esquemaCambiarEstado };
