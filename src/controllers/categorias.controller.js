const categoriasService = require('../services/categorias.service');
const { responderExito } = require('../utils/respuesta');

const presentarCategoria = (categoria) => ({
  id: categoria._id,
  nombre: categoria.nombre,
  descripcion: categoria.descripcion,
});

const listar = async (req, res) => {
  const categorias = await categoriasService.listarCategorias();
  responderExito(res, { categorias: categorias.map(presentarCategoria) });
};

const crear = async (req, res) => {
  const categoria = await categoriasService.crearCategoria(req.datosValidados.body);
  responderExito(res, { categoria: presentarCategoria(categoria) }, 201);
};

const editar = async (req, res) => {
  const { params, body } = req.datosValidados;
  const categoria = await categoriasService.editarCategoria(params.id, body);
  responderExito(res, { categoria: presentarCategoria(categoria) });
};

const eliminar = async (req, res) => {
  await categoriasService.eliminarCategoria(req.datosValidados.params.id);
  responderExito(res, { mensaje: 'Categoría eliminada' });
};

module.exports = { listar, crear, editar, eliminar };
