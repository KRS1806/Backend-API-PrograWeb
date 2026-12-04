const mongoose = require('mongoose');
const { entorno } = require('./entorno');

const conectarBaseDatos = async (uri = entorno.mongodbUri) => {
  await mongoose.connect(uri);
  console.log('Conexión a MongoDB establecida');
};

const desconectarBaseDatos = () => mongoose.disconnect();

module.exports = { conectarBaseDatos, desconectarBaseDatos };
