const escaparExpresionRegular = (texto) => texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const crearBusquedaParcial = (texto) => new RegExp(escaparExpresionRegular(texto), 'i');

module.exports = { crearBusquedaParcial };
