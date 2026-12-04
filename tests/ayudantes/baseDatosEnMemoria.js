const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let servidor;

const iniciarBaseDatosEnMemoria = async () => {
  servidor = await MongoMemoryServer.create();
  await mongoose.connect(servidor.getUri());
  await Promise.all(Object.values(mongoose.models).map((modelo) => modelo.init()));
};

const limpiarColecciones = async () => {
  await Promise.all(Object.values(mongoose.connection.collections).map((coleccion) => coleccion.deleteMany({})));
};

const detenerBaseDatosEnMemoria = async () => {
  await mongoose.disconnect();
  await servidor.stop();
};

module.exports = { iniciarBaseDatosEnMemoria, limpiarColecciones, detenerBaseDatosEnMemoria };
