const { Router } = require('express');
const { consultarSalud } = require('../controllers/salud.controller');

const rutasSalud = Router();

rutasSalud.get('/', consultarSalud);

module.exports = rutasSalud;
