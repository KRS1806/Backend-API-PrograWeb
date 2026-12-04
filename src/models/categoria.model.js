const mongoose = require('mongoose');

const esquemaCategoria = new mongoose.Schema(
  {
    nombre: {
      type: String,
      required: [true, 'El nombre de la categoría es obligatorio'],
      trim: true,
      maxlength: 60,
    },
    descripcion: { type: String, trim: true, maxlength: 300 },
  },
  { timestamps: true }
);

// Collation de fuerza 1: ignora mayúsculas y tildes: "Música" y "musica" son el mismo nombre
esquemaCategoria.index({ nombre: 1 }, { unique: true, collation: { locale: 'es', strength: 1 } });

module.exports = mongoose.model('Categoria', esquemaCategoria);
