const TokenUnicoUso = require('../models/tokenUnicoUso.model');

const crear = (datos) => TokenUnicoUso.create(datos);

// Operación atómica: dos peticiones simultáneas con el mismo token no pueden consumirlo ambas
const consumirSiVigente = ({ tokenHash, tipo }) =>
  TokenUnicoUso.findOneAndUpdate(
    { tokenHash, tipo, usadoEn: null, expiraEn: { $gt: new Date() } },
    { usadoEn: new Date() }
  );

const invalidarPendientes = ({ usuarioId, tipo }) =>
  TokenUnicoUso.updateMany({ usuario: usuarioId, tipo, usadoEn: null }, { usadoEn: new Date() });

module.exports = { crear, consumirSiVigente, invalidarPendientes };
