const TokenRefresco = require('../models/tokenRefresco.model');

const crear = (datos) => TokenRefresco.create(datos);

const buscarPorHash = (tokenHash) => TokenRefresco.findOne({ tokenHash });

// Operación atómica: solo un llamado concurrente logra revocar un mismo token vigente
const revocarSiVigente = (tokenHash) =>
  TokenRefresco.findOneAndUpdate(
    { tokenHash, revocadoEn: null, expiraEn: { $gt: new Date() } },
    { revocadoEn: new Date() }
  );

const revocarTodosDeUsuario = (usuarioId) =>
  TokenRefresco.updateMany({ usuario: usuarioId, revocadoEn: null }, { revocadoEn: new Date() });

module.exports = { crear, buscarPorHash, revocarSiVigente, revocarTodosDeUsuario };
