const { Router } = require('express');
const rutasSalud = require('./salud.routes');
const rutasAuth = require('./auth.routes');
const rutasUsuarios = require('./usuarios.routes');
const rutasCategorias = require('./categorias.routes');
const rutasEventos = require('./eventos.routes');
const rutasReservaciones = require('./reservaciones.routes');
const rutasEntradas = require('./entradas.routes');
const rutasDashboard = require('./dashboard.routes');
const rutasAdmin = require('./admin.routes');
const rutasAlmacenamiento = require('./almacenamiento.routes');
const rutasReportes = require('./reportes.routes');
const { rutasComentariosDeEvento, rutasComentarios } = require('./comentarios.routes');

const rutas = Router();

rutas.use('/health', rutasSalud);
rutas.use('/auth', rutasAuth);
rutas.use('/users', rutasUsuarios);
rutas.use('/categories', rutasCategorias);
rutas.use('/events/:id/comments', rutasComentariosDeEvento);
rutas.use('/events', rutasEventos);
rutas.use('/reservations', rutasReservaciones);
rutas.use('/tickets', rutasEntradas);
rutas.use('/dashboard', rutasDashboard);
rutas.use('/admin', rutasAdmin);
rutas.use('/comments', rutasComentarios);
rutas.use('/uploads', rutasAlmacenamiento);
rutas.use('/reports', rutasReportes);

module.exports = rutas;
