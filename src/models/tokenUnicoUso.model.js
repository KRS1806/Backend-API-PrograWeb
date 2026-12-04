const mongoose = require('mongoose');
const { TIPOS_TOKEN } = require('../utils/constantes');

const esquemaTokenUnicoUso = new mongoose.Schema(
  {
    usuario: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario', required: true },
    tipo: { type: String, enum: Object.values(TIPOS_TOKEN), required: true },
    tokenHash: { type: String, required: true, unique: true },
    expiraEn: { type: Date, required: true },
    usadoEn: { type: Date },
  },
  { timestamps: true }
);

esquemaTokenUnicoUso.index({ expiraEn: 1 }, { expireAfterSeconds: 0 });
esquemaTokenUnicoUso.index({ usuario: 1, tipo: 1 });

module.exports = mongoose.model('TokenUnicoUso', esquemaTokenUnicoUso);
