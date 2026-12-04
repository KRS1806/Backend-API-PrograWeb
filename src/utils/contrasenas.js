const bcrypt = require('bcryptjs');

const RONDAS_BCRYPT = 10;

const hashearContrasena = (contrasena) => bcrypt.hash(contrasena, RONDAS_BCRYPT);

// Hash válido sin dueño: sirve para igualar el tiempo de respuesta cuando el correo no existe
const HASH_FICTICIO = bcrypt.hashSync('contrasena-ficticia', RONDAS_BCRYPT);

const compararContrasena = (contrasena, hash) => bcrypt.compare(contrasena, hash);

module.exports = { hashearContrasena, compararContrasena, HASH_FICTICIO };
