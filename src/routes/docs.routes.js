const { Router } = require('express');
const helmet = require('helmet');
const swaggerUi = require('swagger-ui-express');
const { crearEspecificacion } = require('../config/swagger');

const rutasDocs = Router();

// Swagger UI usa scripts y estilos en línea, que la política de contenido global de helmet bloquea
rutasDocs.use(helmet({ contentSecurityPolicy: false }));
rutasDocs.use('/', swaggerUi.serve, swaggerUi.setup(crearEspecificacion(), { customSiteTitle: 'EventHub API' }));

module.exports = rutasDocs;
