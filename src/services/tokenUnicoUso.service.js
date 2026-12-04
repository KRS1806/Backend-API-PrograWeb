const { VIGENCIA_TOKENS_MS } = require('../utils/constantes');
const { errorSolicitudInvalida } = require('../utils/errorApi');
const { generarTokenAleatorio, hashearToken } = require('../utils/tokens');
const tokenUnicoUsoRepository = require('../repositories/tokenUnicoUso.repository');

const emitirToken = async ({ usuarioId, tipo }) => {
  await tokenUnicoUsoRepository.invalidarPendientes({ usuarioId, tipo });

  const token = generarTokenAleatorio();
  await tokenUnicoUsoRepository.crear({
    usuario: usuarioId,
    tipo,
    tokenHash: hashearToken(token),
    expiraEn: new Date(Date.now() + VIGENCIA_TOKENS_MS[tipo]),
  });

  return token;
};

const consumirToken = async ({ token, tipo }) => {
  const tokenConsumido = await tokenUnicoUsoRepository.consumirSiVigente({ tokenHash: hashearToken(token), tipo });
  if (!tokenConsumido) throw errorSolicitudInvalida('El enlace no es válido o ya expiró');
  return tokenConsumido.usuario;
};

module.exports = { emitirToken, consumirToken };
