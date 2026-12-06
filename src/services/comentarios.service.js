const { ESTADOS_EVENTO } = require('../utils/constantes');
const { errorConflicto, errorNoEncontrado, errorProhibido } = require('../utils/errorApi');
const { asegurarPropietario } = require('../utils/autorizacion');
const { calcularSaltar } = require('../utils/paginacion');
const comentarioRepository = require('../repositories/comentario.repository');
const eventoRepository = require('../repositories/evento.repository');
const reservacionRepository = require('../repositories/reservacion.repository');

const CODIGO_DUPLICADO_MONGO = 11000;
const DECIMALES_PROMEDIO = 10;

const redondearPromedio = (promedio) => (promedio === null ? null : Math.round(promedio * DECIMALES_PROMEDIO) / DECIMALES_PROMEDIO);

// Un borrador es privado: para el resto de personas es como si no existiera
const obtenerEventoVisible = async (eventoId) => {
  const evento = await eventoRepository.buscarPorId(eventoId);
  if (!evento || evento.estado === ESTADOS_EVENTO.BORRADOR) throw errorNoEncontrado('El evento no existe');
  return evento;
};

const asegurarQueSePuedeComentar = async ({ evento, usuarioId }) => {
  if (evento.estado === ESTADOS_EVENTO.CANCELADO) throw errorConflicto('No se puede comentar un evento cancelado');
  if (evento.fecha > new Date()) throw errorConflicto('Solo puedes comentar un evento que ya ocurrió');

  const reservo = await reservacionRepository.existeConfirmada({ eventoId: evento._id, usuarioId });
  if (!reservo) throw errorProhibido('Solo quienes reservaron este evento pueden comentarlo');
};

const listarComentariosDeEvento = async ({ eventoId, pagina, limite }) => {
  await obtenerEventoVisible(eventoId);
  const [comentarios, total, resumen] = await Promise.all([
    comentarioRepository.listarDeEvento({ eventoId, saltar: calcularSaltar({ pagina, limite }), limite }),
    comentarioRepository.contarDeEvento(eventoId),
    comentarioRepository.calcularResumenDeEvento(eventoId),
  ]);
  return { comentarios, total, resumen: { promedio: redondearPromedio(resumen.promedio), total: resumen.total } };
};

const listarComentariosParaModeracion = async ({ evento, usuario, pagina, limite }) => {
  const filtro = { ...(evento && { evento }), ...(usuario && { usuario }) };
  const [comentarios, total] = await Promise.all([
    comentarioRepository.listarTodos({ filtro, saltar: calcularSaltar({ pagina, limite }), limite }),
    comentarioRepository.contar(filtro),
  ]);
  return { comentarios, total };
};

const crearComentario = async ({ usuario, eventoId, datos }) => {
  const evento = await obtenerEventoVisible(eventoId);
  await asegurarQueSePuedeComentar({ evento, usuarioId: usuario.id });

  try {
    const comentario = await comentarioRepository.crear({ ...datos, evento: evento._id, usuario: usuario.id });
    return await comentarioRepository.buscarPorIdConAutor(comentario._id);
  } catch (error) {
    if (error.code === CODIGO_DUPLICADO_MONGO) throw errorConflicto('Ya comentaste este evento');
    throw error;
  }
};

const obtenerComentario = async (id) => {
  const comentario = await comentarioRepository.buscarPorId(id);
  if (!comentario) throw errorNoEncontrado('El comentario no existe');
  return comentario;
};

const editarComentario = async ({ usuario, id, cambios }) => {
  const comentario = await obtenerComentario(id);
  asegurarPropietario(usuario, comentario.usuario);
  return comentarioRepository.actualizarPorId(id, cambios);
};

// El administrador puede eliminar cualquier comentario para moderar el contenido
const eliminarComentario = async ({ usuario, id }) => {
  const comentario = await obtenerComentario(id);
  asegurarPropietario(usuario, comentario.usuario, { permitirAdministrador: true });
  await comentarioRepository.eliminarPorId(id);
};

module.exports = { listarComentariosDeEvento, listarComentariosParaModeracion, crearComentario, editarComentario, eliminarComentario };
