const path = require('path');
const swaggerJsdoc = require('swagger-jsdoc');

const definicion = {
  openapi: '3.0.3',
  info: {
    title: 'EventHub API',
    version: '1.0.0',
    description:
      'API de gestión de eventos y reservaciones. Todas las respuestas usan `{ exito, datos }` y los errores `{ exito: false, error: { codigo, mensaje, detalles? } }`. ' +
      'Para probar rutas protegidas, inicia sesión en `POST /auth/login` y pega el `tokenAcceso` en el botón **Authorize**.',
  },
  servers: [{ url: '/api', description: 'Servidor actual' }],
  tags: [
    { name: 'Salud' },
    { name: 'Autenticación' },
    { name: 'Usuarios' },
    { name: 'Categorías' },
    { name: 'Eventos' },
    { name: 'Reservaciones' },
    { name: 'Entradas' },
    { name: 'Comentarios' },
    { name: 'Archivos' },
    { name: 'Reportes' },
    { name: 'Dashboard' },
    { name: 'Administración' },
  ],
};

// El patrón de búsqueda usa siempre "/", incluso en Windows
const patronDeDocumentacion = path.join(__dirname, '../docs/*.docs.js').replaceAll(path.sep, '/');

const crearEspecificacion = () => swaggerJsdoc({ definition: definicion, apis: [patronDeDocumentacion] });

module.exports = { crearEspecificacion };
