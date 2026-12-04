const mongoose = require('mongoose');

const esquemaComentario = new mongoose.Schema(
  {
    evento: { type: mongoose.Schema.Types.ObjectId, ref: 'Evento', required: true },
    usuario: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario', required: true },
    calificacion: {
      type: Number,
      required: [true, 'La calificación es obligatoria'],
      min: [1, 'La calificación mínima es 1'],
      max: [5, 'La calificación máxima es 5'],
      validate: { validator: Number.isInteger, message: 'La calificación debe ser un número entero' },
    },
    texto: { type: String, trim: true, maxlength: 1000 },
  },
  { timestamps: true }
);

esquemaComentario.index({ evento: 1, usuario: 1 }, { unique: true });
esquemaComentario.index({ evento: 1, createdAt: -1 });

module.exports = mongoose.model('Comentario', esquemaComentario);
