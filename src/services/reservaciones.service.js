const { ESTADOS_EVENTO, ESTADOS_RESERVACION } = require('../utils/constantes');
const { errorConflicto, errorNoEncontrado } = require('../utils/errorApi');
const { asegurarPropietario } = require('../utils/autorizacion');
const { calcularSaltar } = require('../utils/paginacion');
const eventoRepository = require('../repositories/evento.repository');
const reservacionRepository = require('../repositories/reservacion.repository');
const entradaRepository = require('../repositories/entrada.repository');
const usuarioRepository = require('../repositories/usuario.repository');
const correoService = require('./correo.service');

const CODIGO_DUPLICADO_MONGO = 11000;
const HORAS_MINIMAS_PARA_CANCELAR = 24;
const MILISEGUNDOS_POR_HORA = 60 * 60 * 1000;

// Se consulta solo cuando no se pudo reservar, para explicar el motivo exacto
const explicarPorQueNoSePudoReservar = async (eventoId) => {
  const evento = await eventoRepository.buscarPorId(eventoId);
  if (!evento || evento.estado === ESTADOS_EVENTO.BORRADOR) return errorNoEncontrado('El evento no existe');
  if (evento.estado !== ESTADOS_EVENTO.PUBLICADO) return errorConflicto('El evento no está disponible para reservar');
  if (evento.fecha <= new Date()) return errorConflicto('El evento ya ocurrió');
  return errorConflicto('No quedan espacios disponibles');
};

const crearReservacionOCompensar = async ({ eventoId, usuarioId }) => {
  try {
    return await reservacionRepository.crear({ evento: eventoId, usuario: usuarioId });
  } catch (error) {
    await eventoRepository.devolverEspacio(eventoId);
    if (error.code === CODIGO_DUPLICADO_MONGO) {
      throw errorConflicto('Ya tienes una reservación confirmada para este evento');
    }
    throw error;
  }
};

const crearEntradaOCompensar = async ({ reservacion, eventoId, usuarioId }) => {
  try {
    return await entradaRepository.crear({ reservacion: reservacion._id, evento: eventoId, usuario: usuarioId });
  } catch (error) {
    await reservacionRepository.eliminarPorId(reservacion._id);
    await eventoRepository.devolverEspacio(eventoId);
    throw error;
  }
};

const reservar = async ({ usuario, eventoId }) => {
  const evento = await eventoRepository.tomarEspacio(eventoId);
  if (!evento) throw await explicarPorQueNoSePudoReservar(eventoId);

  const reservacion = await crearReservacionOCompensar({ eventoId, usuarioId: usuario.id });
  const entrada = await crearEntradaOCompensar({ reservacion, eventoId, usuarioId: usuario.id });

  const propietario = await usuarioRepository.buscarPorId(usuario.id);
  await correoService.enviarCorreoReservaConfirmada({ usuario: propietario, evento, entrada }).catch(() => {});

  return { reservacion: await reservacionRepository.buscarPorIdConEvento(reservacion._id), entrada };
};

// Quien no es dueño recibe 404: no se revela que la reservación existe
const obtenerReservacionPropia = async ({ usuario, id }) => {
  const reservacion = await reservacionRepository.buscarPorIdConEvento(id);
  if (!reservacion || String(reservacion.usuario) !== usuario.id) throw errorNoEncontrado('La reservación no existe');
  return reservacion;
};

const asegurarQueFaltanAlMenosHoras = (evento) => {
  const horasRestantes = (evento.fecha - Date.now()) / MILISEGUNDOS_POR_HORA;
  if (horasRestantes < HORAS_MINIMAS_PARA_CANCELAR) {
    throw errorConflicto(`Solo puedes cancelar hasta ${HORAS_MINIMAS_PARA_CANCELAR} horas antes del evento`);
  }
};

// Cancelar dos veces es seguro: el espacio se devuelve solo si esta petición fue la que cambió el estado
const cancelarReservacion = async ({ usuario, id }) => {
  const reservacion = await obtenerReservacionPropia({ usuario, id });
  if (reservacion.estado === ESTADOS_RESERVACION.CANCELADA) return reservacion;
  asegurarQueFaltanAlMenosHoras(reservacion.evento);

  const cancelada = await reservacionRepository.cancelarSiEstaConfirmada(id);
  if (!cancelada) return reservacionRepository.buscarPorIdConEvento(id);

  await entradaRepository.anularDeReservacion(id);
  await eventoRepository.devolverEspacio(cancelada.evento._id);
  const propietario = await usuarioRepository.buscarPorId(usuario.id);
  await correoService.enviarCorreoReservaCancelada({ usuario: propietario, evento: cancelada.evento }).catch(() => {});
  return cancelada;
};

const listarReservacionesDeUsuario = async ({ usuario, estado, pagina, limite }) => {
  const filtro = { usuario: usuario.id, ...(estado && { estado }) };
  const [reservaciones, total] = await Promise.all([
    reservacionRepository.listarDeUsuario({ filtro, saltar: calcularSaltar({ pagina, limite }), limite }),
    reservacionRepository.contar(filtro),
  ]);
  return { reservaciones, total };
};

// El organizador ve las reservaciones de sus eventos; el administrador, las de cualquiera
const listarReservacionesDeEvento = async ({ usuario, eventoId, estado, pagina, limite }) => {
  const evento = await eventoRepository.buscarPorId(eventoId);
  if (!evento) throw errorNoEncontrado('El evento no existe');
  asegurarPropietario(usuario, evento.organizador, { permitirAdministrador: true });

  const filtro = { evento: eventoId, ...(estado && { estado }) };
  const [reservaciones, total] = await Promise.all([
    reservacionRepository.listarDeEvento({ filtro, saltar: calcularSaltar({ pagina, limite }), limite }),
    reservacionRepository.contar(filtro),
  ]);
  return { reservaciones, total };
};

const listarTodasLasReservaciones = async ({ estado, evento, usuario, pagina, limite }) => {
  const filtro = { ...(estado && { estado }), ...(evento && { evento }), ...(usuario && { usuario }) };
  const [reservaciones, total] = await Promise.all([
    reservacionRepository.listarTodas({ filtro, saltar: calcularSaltar({ pagina, limite }), limite }),
    reservacionRepository.contar(filtro),
  ]);
  return { reservaciones, total };
};

// El evento ya está cancelado, por lo que no se devuelven espacios: nadie más puede reservarlo
const cancelarReservacionesDeEvento = async (evento) => {
  const confirmadas = await reservacionRepository.listarConfirmadasDeEvento(evento._id);
  await reservacionRepository.cancelarConfirmadasDeEvento(evento._id);
  await entradaRepository.anularDeEvento(evento._id);
  await Promise.all(
    confirmadas.map((reservacion) =>
      correoService.enviarCorreoReservaCancelada({ usuario: reservacion.usuario, evento }).catch(() => {})
    )
  );
};

module.exports = {
  reservar,
  obtenerReservacionPropia,
  cancelarReservacion,
  listarReservacionesDeUsuario,
  listarReservacionesDeEvento,
  listarTodasLasReservaciones,
  cancelarReservacionesDeEvento,
};
