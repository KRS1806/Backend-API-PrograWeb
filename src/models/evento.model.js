const mongoose = require('mongoose');
const { ESTADOS_EVENTO } = require('../utils/constantes');

const esquemaEvento = new mongoose.Schema(
  {
    nombre: { type: String, required: [true, 'El nombre es obligatorio'], trim: true, maxlength: 150 },
    descripcion: { type: String, required: [true, 'La descripción es obligatoria'], trim: true, maxlength: 3000 },
    categoria: { type: mongoose.Schema.Types.ObjectId, ref: 'Categoria', required: [true, 'La categoría es obligatoria'] },
    imagenClave: { type: String, trim: true },
    ubicacion: {
      direccion: { type: String, required: [true, 'La dirección es obligatoria'], trim: true },
      ciudad: { type: String, required: [true, 'La ciudad es obligatoria'], trim: true },
    },
    fecha: { type: Date, required: [true, 'La fecha y hora son obligatorias'] },
    capacidadMaxima: {
      type: Number,
      required: [true, 'La capacidad máxima es obligatoria'],
      min: [1, 'La capacidad máxima debe ser al menos 1'],
      validate: { validator: Number.isInteger, message: 'La capacidad máxima debe ser un número entero' },
    },
    espaciosDisponibles: {
      type: Number,
      min: [0, 'Los espacios disponibles no pueden ser negativos'],
      validate: {
        validator: function noSuperaCapacidad(valor) {
          return valor <= this.capacidadMaxima;
        },
        message: 'Los espacios disponibles no pueden superar la capacidad máxima',
      },
    },
    precio: { type: Number, default: 0, min: [0, 'El precio no puede ser negativo'] },
    estado: { type: String, enum: Object.values(ESTADOS_EVENTO), default: ESTADOS_EVENTO.BORRADOR },
    organizador: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario', required: true },
  },
  { timestamps: true }
);

esquemaEvento.pre('validate', function completarEspaciosDisponibles() {
  if (this.isNew && this.espaciosDisponibles === undefined) {
    this.espaciosDisponibles = this.capacidadMaxima;
  }
});

esquemaEvento.index({ estado: 1, fecha: 1 });
esquemaEvento.index({ categoria: 1 });
esquemaEvento.index({ organizador: 1 });
esquemaEvento.index({ nombre: 'text', descripcion: 'text' });

module.exports = mongoose.model('Evento', esquemaEvento);
