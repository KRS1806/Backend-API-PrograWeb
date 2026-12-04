const { errorConflicto, errorNoEncontrado } = require('../utils/errorApi');
const categoriaRepository = require('../repositories/categoria.repository');
const eventoRepository = require('../repositories/evento.repository');

const CODIGO_DUPLICADO_MONGO = 11000;

const asegurarQueExiste = (categoria) => {
  if (!categoria) throw errorNoEncontrado('La categoría no existe');
  return categoria;
};

const traducirDuplicado = (error) => {
  if (error.code === CODIGO_DUPLICADO_MONGO) throw errorConflicto('Ya existe una categoría con ese nombre');
  throw error;
};

const listarCategorias = () => categoriaRepository.listar();

const crearCategoria = (datos) => categoriaRepository.crear(datos).catch(traducirDuplicado);

const editarCategoria = async (id, cambios) =>
  asegurarQueExiste(await categoriaRepository.actualizarPorId(id, cambios).catch(traducirDuplicado));

const eliminarCategoria = async (id) => {
  asegurarQueExiste(await categoriaRepository.buscarPorId(id));
  if (await eventoRepository.existeConCategoria(id)) {
    throw errorConflicto('No se puede eliminar una categoría que tiene eventos asociados');
  }
  await categoriaRepository.eliminarPorId(id);
};

module.exports = { listarCategorias, crearCategoria, editarCategoria, eliminarCategoria };
