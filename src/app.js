const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const morgan = require('morgan');
const { entorno } = require('./config/entorno');
const { limitadorPeticiones } = require('./middlewares/limitadorPeticiones');
const rutaNoEncontrada = require('./middlewares/rutaNoEncontrada');
const manejadorErrores = require('./middlewares/manejadorErrores');
const rutas = require('./routes');
const rutasDocs = require('./routes/docs.routes');

const crearApp = () => {
  const app = express();

  app.use('/docs', rutasDocs);
  app.use(helmet());
  app.use(cors({ origin: entorno.origenesPermitidos, credentials: true }));
  if (entorno.ambiente !== 'test') app.use(morgan('dev'));
  app.use(limitadorPeticiones);
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  app.use('/api', rutas);

  app.use(rutaNoEncontrada);
  app.use(manejadorErrores);

  return app;
};

module.exports = { crearApp };
