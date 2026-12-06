const Usuario = require('../models/usuario.model');

const crear = (datos) => Usuario.create(datos);

const buscarPorId = (id) => Usuario.findById(id);

const buscarAutorizacionPorId = (id) => Usuario.findById(id).select('rol estado').lean();

const buscarPorEmail = (email) => Usuario.findOne({ email: email.toLowerCase() });

const buscarPorEmailConContrasena = (email) =>
  Usuario.findOne({ email: email.toLowerCase() }).select('+contrasenaHash');

const marcarCorreoVerificado = (id) => Usuario.updateOne({ _id: id }, { correoVerificado: true });

const actualizarContrasena = (id, contrasenaHash) => Usuario.updateOne({ _id: id }, { contrasenaHash });

const buscarPorGoogleId = (googleId) => Usuario.findOne({ googleId });

// Google ya comprobó el correo: si la cuenta no estaba verificada, se descarta la contraseña
// con la que alguien más pudo haberla registrado antes de que el dueño real llegara
const vincularCuentaGoogle = ({ id, googleId, descartarContrasena }) =>
  Usuario.updateOne(
    { _id: id },
    { $set: { googleId, correoVerificado: true }, ...(descartarContrasena && { $unset: { contrasenaHash: 1 } }) }
  );

const listar = ({ filtro, saltar, limite }) =>
  Usuario.find(filtro).sort({ createdAt: -1, _id: -1 }).skip(saltar).limit(limite);

const contar = (filtro) => Usuario.countDocuments(filtro);

const actualizarPorId = (id, cambios) => Usuario.findByIdAndUpdate(id, cambios, { new: true, runValidators: true });

const contarPorRolYEstado = async () => {
  const [resultado] = await Usuario.aggregate([
    {
      $facet: {
        porRol: [{ $group: { _id: '$rol', total: { $sum: 1 } } }],
        porEstado: [{ $group: { _id: '$estado', total: { $sum: 1 } } }],
      },
    },
  ]);
  return resultado;
};

module.exports = {
  contarPorRolYEstado,
  crear,
  listar,
  contar,
  actualizarPorId,
  buscarPorGoogleId,
  vincularCuentaGoogle,
  buscarPorId,
  buscarAutorizacionPorId,
  buscarPorEmail,
  buscarPorEmailConContrasena,
  marcarCorreoVerificado,
  actualizarContrasena,
};
