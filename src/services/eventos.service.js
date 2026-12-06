const { ESTADOS_EVENTO, ROLES } = require('../utils/constantes');
const { errorConflicto, errorNoEncontrado, errorSolicitudInvalida } = require('../utils/errorApi');
const { asegurarPropietario } = require('../utils/autorizacion');
const { crearBusquedaParcial } = require('../utils/busqueda');
const { calcularSaltar } = require('../utils/paginacion');
const eventoRepository = require('../repositories/evento.repository');
const categoriaRepository = require('../repositories/categoria.repository');
const reservacionesService = require('./reservaciones.service');

const ESTADOS_EDITABLES = [ESTADOS_EVENTO.BORRADOR, ESTADOS_EVENTO.PUBLICADO];

const mensajeEventoCambio = 'El evento cambió mientras lo modificabas, intenta de nuevo';

const aplicarCriteriosComunes = (filtro, { categoria, ciudad, busqueda }) => {
  if (categoria) filtro.categoria = categoria;
  if (ciudad) filtro['ubicacion.ciudad'] = crearBusquedaParcial(ciudad);
  if (busqueda) {
    const coincidencia = crearBusquedaParcial(busqueda);
    filtro.$or = [{ nombre: coincidencia }, { descripcion: coincidencia }];
  }
  return filtro;
};

const construirFiltroPublico = ({ desde, hasta, ...criterios }) => {
  const ahora = new Date();
  const fecha = { $gte: desde && desde > ahora ? desde : ahora };
  if (hasta) fecha.$lte = hasta;
  return aplicarCriteriosComunes({ estado: ESTADOS_EVENTO.PUBLICADO, fecha }, criterios);
};

// El administrador ve eventos de cualquier estado y del pasado, y puede filtrar por organizador
const construirFiltroAdministrador = ({ estado, organizador, desde, hasta, ...criterios }) => {
  const filtro = {};
  if (estado) filtro.estado = estado;
  if (organizador) filtro.organizador = organizador;
  if (desde || hasta) filtro.fecha = { ...(desde && { $gte: desde }), ...(hasta && { $lte: hasta }) };
  return aplicarCriteriosComunes(filtro, criterios);
};

const listarConFiltro = async ({ filtro, orden, pagina, limite }) => {
  const [eventos, total] = await Promise.all([
    eventoRepository.listar({ filtro, orden, saltar: calcularSaltar({ pagina, limite }), limite }),
    eventoRepository.contar(filtro),
  ]);
  return { eventos, total };
};

const listarEventosPublicos = ({ orden, pagina, limite, ...criterios }) =>
  listarConFiltro({ filtro: construirFiltroPublico(criterios), orden, pagina, limite });

const listarEventosParaAdministrador = ({ orden, pagina, limite, ...criterios }) =>
  listarConFiltro({ filtro: construirFiltroAdministrador(criterios), orden, pagina, limite });

const listarEventosDelOrganizador = ({ usuario, estado, orden, pagina, limite }) =>
  listarConFiltro({ filtro: { organizador: usuario.id, ...(estado && { estado }) }, orden, pagina, limite });

const esDuenoOAdministrador = (usuario, organizadorId) =>
  Boolean(usuario) && (usuario.rol === ROLES.ADMINISTRADOR || String(organizadorId) === usuario.id);

// Un borrador es privado: para el resto de personas es como si no existiera
const obtenerEvento = async ({ id, usuario }) => {
  const evento = await eventoRepository.buscarPorIdConRelaciones(id);
  const visible =
    evento && (evento.estado !== ESTADOS_EVENTO.BORRADOR || esDuenoOAdministrador(usuario, evento.organizador._id));
  if (!visible) throw errorNoEncontrado('El evento no existe');
  return evento;
};

const asegurarCategoria = async (categoriaId) => {
  if (!(await categoriaRepository.buscarPorId(categoriaId))) throw errorSolicitudInvalida('La categoría no existe');
};

const obtenerEventoGestionable = async ({ id, usuario }) => {
  const evento = await eventoRepository.buscarPorId(id);
  if (!evento) throw errorNoEncontrado('El evento no existe');
  asegurarPropietario(usuario, evento.organizador, { permitirAdministrador: true });
  return evento;
};

const asegurarEstado = (evento, estadosPermitidos, mensaje) => {
  if (!estadosPermitidos.includes(evento.estado)) throw errorConflicto(mensaje);
};

const asegurarResultado = (evento) => {
  if (!evento) throw errorConflicto(mensajeEventoCambio);
  return evento;
};

const crearEvento = async ({ usuario, datos }) => {
  await asegurarCategoria(datos.categoria);
  const evento = await eventoRepository.crear({ ...datos, organizador: usuario.id });
  return eventoRepository.buscarPorIdConRelaciones(evento._id);
};

const aplicarCambiosDeCapacidad = ({ evento, capacidadMaxima, cambios }) => {
  const reservados = evento.capacidadMaxima - evento.espaciosDisponibles;
  if (capacidadMaxima < reservados) {
    throw errorConflicto(`La capacidad no puede ser menor a las ${reservados} reservaciones confirmadas`);
  }
  return eventoRepository.ajustarCapacidad({
    id: evento._id,
    estados: ESTADOS_EDITABLES,
    capacidadActual: evento.capacidadMaxima,
    capacidadNueva: capacidadMaxima,
    cambios,
  });
};

const editarEvento = async ({ usuario, id, cambios }) => {
  const evento = await obtenerEventoGestionable({ id, usuario });
  asegurarEstado(evento, ESTADOS_EDITABLES, 'Solo se puede editar un evento en borrador o publicado');
  if (cambios.categoria) await asegurarCategoria(cambios.categoria);

  const { capacidadMaxima, ...resto } = cambios;
  const actualizado =
    capacidadMaxima === undefined
      ? await eventoRepository.actualizarSiEstaEnEstado({ id, estados: ESTADOS_EDITABLES, cambios: { $set: resto } })
      : await aplicarCambiosDeCapacidad({ evento, capacidadMaxima, cambios: resto });
  return asegurarResultado(actualizado);
};

const publicarEvento = async ({ usuario, id }) => {
  const evento = await obtenerEventoGestionable({ id, usuario });
  asegurarEstado(evento, [ESTADOS_EVENTO.BORRADOR], 'Solo se puede publicar un evento en borrador');
  if (evento.fecha <= new Date()) throw errorConflicto('No se puede publicar un evento cuya fecha ya pasó');

  return asegurarResultado(
    await eventoRepository.actualizarSiEstaEnEstado({
      id,
      estados: [ESTADOS_EVENTO.BORRADOR],
      cambios: { estado: ESTADOS_EVENTO.PUBLICADO },
    })
  );
};

const cancelarEvento = async ({ usuario, id }) => {
  const evento = await obtenerEventoGestionable({ id, usuario });
  asegurarEstado(evento, ESTADOS_EDITABLES, 'Solo se puede cancelar un evento en borrador o publicado');

  const cancelado = asegurarResultado(
    await eventoRepository.actualizarSiEstaEnEstado({
      id,
      estados: ESTADOS_EDITABLES,
      cambios: { estado: ESTADOS_EVENTO.CANCELADO },
    })
  );
  await reservacionesService.cancelarReservacionesDeEvento(cancelado);
  return cancelado;
};

module.exports = {
  listarEventosPublicos,
  listarEventosParaAdministrador,
  listarEventosDelOrganizador,
  obtenerEvento,
  crearEvento,
  editarEvento,
  publicarEvento,
  cancelarEvento,
};
