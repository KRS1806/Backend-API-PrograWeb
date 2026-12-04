const { Router } = require('express');
const rutasSalud = require('./salud.routes');
const rutasAuth = require('./auth.routes');
const rutasUsuarios = require('./usuarios.routes');
const rutasCategorias = require('./categorias.routes');

const rutas = Router();

rutas.use('/health', rutasSalud);
rutas.use('/auth', rutasAuth);
rutas.use('/users', rutasUsuarios);
rutas.use('/categories', rutasCategorias);

module.exports = rutas;
