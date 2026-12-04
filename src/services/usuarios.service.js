const { errorNoEncontrado, errorProhibido } = require('../utils/errorApi');
const { ESTADOS_USUARIO } = require('../utils/constantes');
const { crearBusquedaParcial } = require('../utils/busqueda');
const { calcularSaltar } = require('../utils/paginacion');
const usuarioRepository = require('../repositories/usuario.repository');
const tokenRefrescoRepository = require('../repositories/tokenRefresco.repository');

const construirFiltro = ({ rol, estado, busqueda }) => {
  const filtro = {};
  if (rol) filtro.rol = rol;
  if (estado) filtro.estado = estado;
  if (busqueda) {
    const coincidencia = crearBusquedaParcial(busqueda);
    filtro.$or = [{ nombre: coincidencia }, { email: coincidencia }];
  }
  return filtro;
};

const asegurarQueNoEsUnoMismo = (administrador, usuarioId, accion) => {
  if (String(administrador.id) === String(usuarioId)) {
    throw errorProhibido(`No puedes ${accion} de tu propia cuenta`);
  }
};

const asegurarQueExiste = (usuario) => {
  if (!usuario) throw errorNoEncontrado('El usuario no existe');
  return usuario;
};

const listarUsuarios = async ({ pagina, limite, ...criterios }) => {
  const filtro = construirFiltro(criterios);
  const [usuarios, total] = await Promise.all([
    usuarioRepository.listar({ filtro, saltar: calcularSaltar({ pagina, limite }), limite }),
    usuarioRepository.contar(filtro),
  ]);
  return { usuarios, total };
};

const obtenerUsuario = async (id) => asegurarQueExiste(await usuarioRepository.buscarPorId(id));

const cambiarRol = async ({ administrador, id, rol }) => {
  asegurarQueNoEsUnoMismo(administrador, id, 'cambiar el rol');
  return asegurarQueExiste(await usuarioRepository.actualizarPorId(id, { rol }));
};

const cambiarEstado = async ({ administrador, id, estado }) => {
  asegurarQueNoEsUnoMismo(administrador, id, 'cambiar el estado');
  const usuario = asegurarQueExiste(await usuarioRepository.actualizarPorId(id, { estado }));
  if (estado === ESTADOS_USUARIO.SUSPENDIDO) await tokenRefrescoRepository.revocarTodosDeUsuario(id);
  return usuario;
};

module.exports = { listarUsuarios, obtenerUsuario, cambiarRol, cambiarEstado };
