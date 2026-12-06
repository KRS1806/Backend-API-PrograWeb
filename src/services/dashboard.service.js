const {
  ESTADOS_EVENTO,
  ESTADOS_RESERVACION,
  ESTADOS_ENTRADA,
  ESTADOS_USUARIO,
  ROLES,
} = require('../utils/constantes');
const usuarioRepository = require('../repositories/usuario.repository');
const categoriaRepository = require('../repositories/categoria.repository');
const entradaRepository = require('../repositories/entrada.repository');
const comentarioRepository = require('../repositories/comentario.repository');
const eventoRepository = require('../repositories/evento.repository');
const reservacionRepository = require('../repositories/reservacion.repository');

const DIAS_DE_HISTORIAL = 30;
const MILISEGUNDOS_POR_DIA = 24 * 60 * 60 * 1000;

const calcularPorcentajeOcupacion = ({ capacidadTotal, espaciosDisponibles }) =>
  capacidadTotal === 0 ? 0 : Math.round(((capacidadTotal - espaciosDisponibles) / capacidadTotal) * 1000) / 10;

const totalPorEstado = (conteos, estado) => conteos.find((conteo) => conteo._id === estado)?.total ?? 0;

const agruparConteos = (conteos, valores) =>
  Object.fromEntries(Object.values(valores).map((valor) => [valor, totalPorEstado(conteos, valor)]));

const sumarConteos = (conteos) => conteos.reduce((suma, conteo) => suma + conteo.total, 0);

const armarReservaciones = (conteos) => ({
  confirmadas: totalPorEstado(conteos, ESTADOS_RESERVACION.CONFIRMADA),
  canceladas: totalPorEstado(conteos, ESTADOS_RESERVACION.CANCELADA),
});

const armarEventosPorEstado = (conteos) => agruparConteos(conteos, ESTADOS_EVENTO);

const armarOcupacion = ({ capacidadTotal, espaciosDisponibles }) => ({
  capacidadTotal,
  espaciosDisponibles,
  espaciosOcupados: capacidadTotal - espaciosDisponibles,
  porcentaje: calcularPorcentajeOcupacion({ capacidadTotal, espaciosDisponibles }),
});

const DECIMALES_PROMEDIO = 10;
const redondearPromedio = (promedio) =>
  promedio === null ? null : Math.round(promedio * DECIMALES_PROMEDIO) / DECIMALES_PROMEDIO;

const armarEventoProximo = (evento) => ({
  id: evento._id,
  nombre: evento.nombre,
  fecha: evento.fecha,
  capacidadMaxima: evento.capacidadMaxima,
  espaciosDisponibles: evento.espaciosDisponibles,
  reservaciones: evento.capacidadMaxima - evento.espaciosDisponibles,
  porcentajeOcupacion: calcularPorcentajeOcupacion({
    capacidadTotal: evento.capacidadMaxima,
    espaciosDisponibles: evento.espaciosDisponibles,
  }),
});

// Las reservaciones se cuentan sobre todos los eventos del organizador; la ocupación, solo sobre los activos
// (publicados que aún no ocurren), porque los demás ya no tienen espacios que ocupar
const obtenerDashboardDeOrganizador = async (organizadorId) => {
  const estadisticas = await eventoRepository.calcularEstadisticasDeOrganizador(organizadorId);
  const desde = new Date(Date.now() - DIAS_DE_HISTORIAL * MILISEGUNDOS_POR_DIA);

  const [reservacionesPorEstado, reservacionesPorDia] = await Promise.all([
    reservacionRepository.contarPorEstado({ eventosIds: estadisticas.identificadores }),
    reservacionRepository.contarPorDia({ eventosIds: estadisticas.identificadores, desde }),
  ]);

  const { cantidad, capacidadTotal, espaciosDisponibles } = estadisticas.activos;
  const eventosPorEstado = armarEventosPorEstado(estadisticas.porEstado);

  return {
    resumen: {
      eventosCreados: estadisticas.identificadores.length,
      eventosActivos: cantidad,
      eventosPorEstado,
      reservaciones: armarReservaciones(reservacionesPorEstado),
      ocupacion: armarOcupacion({ capacidadTotal, espaciosDisponibles }),
    },
    eventosProximos: estadisticas.proximos.map(armarEventoProximo),
    reservacionesPorDia: reservacionesPorDia.map(({ _id, total }) => ({ fecha: _id, total })),
  };
};

const obtenerDashboardDeAdministrador = async () => {
  const desde = new Date(Date.now() - DIAS_DE_HISTORIAL * MILISEGUNDOS_POR_DIA);

  const [usuarios, eventos, reservacionesPorEstado, reservacionesPorDia, entradasPorEstado, comentarios, categorias, masReservados] =
    await Promise.all([
      usuarioRepository.contarPorRolYEstado(),
      eventoRepository.calcularEstadisticasGenerales(),
      reservacionRepository.contarPorEstado(),
      reservacionRepository.contarPorDia({ desde }),
      entradaRepository.contarPorEstado(),
      comentarioRepository.calcularResumenGeneral(),
      categoriaRepository.contar(),
      reservacionRepository.calcularEventosMasReservados(),
    ]);

  const { cantidad, capacidadTotal, espaciosDisponibles } = eventos.activos;

  return {
    resumen: {
      usuarios: {
        total: sumarConteos(usuarios.porRol),
        porRol: agruparConteos(usuarios.porRol, ROLES),
        porEstado: agruparConteos(usuarios.porEstado, ESTADOS_USUARIO),
      },
      eventos: {
        total: sumarConteos(eventos.porEstado),
        activos: cantidad,
        porEstado: armarEventosPorEstado(eventos.porEstado),
        ocupacion: armarOcupacion({ capacidadTotal, espaciosDisponibles }),
      },
      reservaciones: { total: sumarConteos(reservacionesPorEstado), ...armarReservaciones(reservacionesPorEstado) },
      entradas: agruparConteos(entradasPorEstado, ESTADOS_ENTRADA),
      comentarios: { total: comentarios.total, promedioCalificacion: redondearPromedio(comentarios.promedio) },
      categorias,
    },
    eventosMasReservados: masReservados,
    reservacionesPorDia: reservacionesPorDia.map(({ _id, total }) => ({ fecha: _id, total })),
  };
};

module.exports = { obtenerDashboardDeOrganizador, obtenerDashboardDeAdministrador };
