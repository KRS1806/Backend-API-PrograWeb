const { ESTADOS_ENTRADA, ESTADOS_EVENTO } = require('../utils/constantes');
const { errorConflicto, errorNoEncontrado } = require('../utils/errorApi');
const { asegurarPropietario } = require('../utils/autorizacion');
const { extraerCodigoEntrada, firmarCodigoEntrada } = require('../utils/firmaEntrada');
const { generarImagenQr } = require('../utils/generadorQr');
const { calcularSaltar } = require('../utils/paginacion');
const entradaRepository = require('../repositories/entrada.repository');

const mensajeEntradaUsada = 'La entrada ya fue utilizada';

const listarEntradasDeUsuario = async ({ usuario, estado, pagina, limite }) => {
  const filtro = { usuario: usuario.id, ...(estado && { estado }) };
  const [entradas, total] = await Promise.all([
    entradaRepository.listarDeUsuario({ filtro, saltar: calcularSaltar({ pagina, limite }), limite }),
    entradaRepository.contar(filtro),
  ]);
  return { entradas, total };
};

// Quien no es dueño recibe 404: no se revela que la entrada existe
const obtenerEntradaPropia = async ({ usuario, id }) => {
  const entrada = await entradaRepository.buscarPorIdConRelaciones(id);
  if (!entrada || String(entrada.usuario._id) !== usuario.id) throw errorNoEncontrado('La entrada no existe');

  const qr = entrada.estado === ESTADOS_ENTRADA.VALIDA ? await generarImagenQr(firmarCodigoEntrada(entrada.codigo)) : undefined;
  return { entrada, qr };
};

const asegurarQueSePuedeUsar = (entrada) => {
  if (entrada.estado === ESTADOS_ENTRADA.ANULADA) throw errorConflicto('La entrada fue anulada');
  if (entrada.estado === ESTADOS_ENTRADA.USADA) throw errorConflicto(mensajeEntradaUsada);
  if (entrada.evento.estado !== ESTADOS_EVENTO.PUBLICADO) throw errorConflicto('El evento no está activo');
};

const validarEntrada = async ({ usuario, contenidoQr }) => {
  const codigo = extraerCodigoEntrada(contenidoQr);
  const entrada = await entradaRepository.buscarPorCodigoConRelaciones(codigo);
  if (!entrada) throw errorNoEncontrado('La entrada no existe');

  asegurarPropietario(usuario, entrada.evento.organizador, { permitirAdministrador: true });
  asegurarQueSePuedeUsar(entrada);

  const usada = await entradaRepository.marcarComoUsadaSiEsValida(codigo);
  if (!usada) throw errorConflicto(mensajeEntradaUsada);
  return entradaRepository.buscarPorIdConRelaciones(usada._id);
};

module.exports = { listarEntradasDeUsuario, obtenerEntradaPropia, validarEntrada };
