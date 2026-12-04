const crypto = require('crypto');
const mongoose = require('mongoose');
const { ESTADOS_ENTRADA } = require('../utils/constantes');

const esquemaEntrada = new mongoose.Schema(
  {
    codigo: { type: String, required: true, unique: true, default: () => crypto.randomUUID() },
    reservacion: { type: mongoose.Schema.Types.ObjectId, ref: 'Reservacion', required: true, unique: true },
    evento: { type: mongoose.Schema.Types.ObjectId, ref: 'Evento', required: true },
    usuario: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario', required: true },
    estado: { type: String, enum: Object.values(ESTADOS_ENTRADA), default: ESTADOS_ENTRADA.VALIDA },
    fechaUso: { type: Date },
  },
  { timestamps: true }
);

esquemaEntrada.index({ usuario: 1 });

module.exports = mongoose.model('Entrada', esquemaEntrada);
