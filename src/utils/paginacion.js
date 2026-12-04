const { z } = require('zod');

const LIMITE_MAXIMO = 50;
const LIMITE_POR_DEFECTO = 10;

const esquemaPaginacion = {
  page: z.coerce
    .number({ error: 'La página debe ser un número' })
    .int('La página debe ser un número entero')
    .min(1, 'La página debe ser mayor o igual a 1')
    .default(1),
  limit: z.coerce
    .number({ error: 'El límite debe ser un número' })
    .int('El límite debe ser un número entero')
    .min(1, 'El límite debe ser mayor o igual a 1')
    .max(LIMITE_MAXIMO, `El límite no puede superar ${LIMITE_MAXIMO}`)
    .default(LIMITE_POR_DEFECTO),
};

const calcularSaltar = ({ pagina, limite }) => (pagina - 1) * limite;

const armarPaginacion = ({ pagina, limite, total }) => ({
  pagina,
  limite,
  total,
  totalPaginas: Math.ceil(total / limite),
});

module.exports = { esquemaPaginacion, calcularSaltar, armarPaginacion };
