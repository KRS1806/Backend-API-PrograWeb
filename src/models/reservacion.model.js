const mongoose = require('mongoose');
const { ESTADOS_RESERVACION } = require('../utils/constantes');

const esquemaReservacion = new mongoose.Schema(
  {
    evento: { type: mongoose.Schema.Types.ObjectId, ref: 'Evento', required: true },
    usuario: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario', required: true },
    estado: { type: String, enum: Object.values(ESTADOS_RESERVACION), default: ESTADOS_RESERVACION.CONFIRMADA },
    fechaCancelacion: { type: Date },
  },
  { timestamps: true }
);

esquemaReservacion.index(
  { evento: 1, usuario: 1 },
  { unique: true, partialFilterExpression: { estado: ESTADOS_RESERVACION.CONFIRMADA } }
);
esquemaReservacion.index({ usuario: 1, createdAt: -1 });

module.exports = mongoose.model('Reservacion', esquemaReservacion);
