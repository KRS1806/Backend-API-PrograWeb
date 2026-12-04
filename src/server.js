const { entorno, validarVariablesObligatorias } = require('./config/entorno');
const { conectarBaseDatos } = require('./config/baseDatos');
const { crearApp } = require('./app');

const iniciarServidor = async () => {
  validarVariablesObligatorias();
  await conectarBaseDatos();
  crearApp().listen(entorno.puerto, () => {
    console.log(`API escuchando en el puerto ${entorno.puerto}`);
  });
};

iniciarServidor().catch((error) => {
  console.error('No se pudo iniciar el servidor:', error.message);
  process.exit(1);
});
