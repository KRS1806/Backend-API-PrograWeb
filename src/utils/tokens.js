const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { entorno } = require('../config/entorno');
const { errorNoAutenticado } = require('./errorApi');

const ALGORITMO_JWT = 'HS256';

const generarTokenAleatorio = () => crypto.randomBytes(48).toString('hex');

const hashearToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

const firmarTokenAcceso = (usuario) =>
  jwt.sign({ rol: usuario.rol }, entorno.jwtSecreto, {
    algorithm: ALGORITMO_JWT,
    subject: String(usuario._id),
    expiresIn: entorno.jwtExpiracionAcceso,
  });

const verificarTokenAcceso = (token) => {
  try {
    return jwt.verify(token, entorno.jwtSecreto, { algorithms: [ALGORITMO_JWT] });
  } catch {
    throw errorNoAutenticado('La sesión expiró o el token no es válido');
  }
};

module.exports = { generarTokenAleatorio, hashearToken, firmarTokenAcceso, verificarTokenAcceso };
