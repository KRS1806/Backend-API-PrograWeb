const { z } = require('zod');

const idMongo = z.string({ error: 'El identificador es obligatorio' }).regex(/^[0-9a-fA-F]{24}$/, 'El identificador no es válido');

const esquemaParametroId = z.object({ id: idMongo });

module.exports = { idMongo, esquemaParametroId };
