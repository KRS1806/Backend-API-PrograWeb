const mongoose = require('mongoose');

const esquemaTokenRefresco = new mongoose.Schema(
  {
    usuario: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario', required: true },
    tokenHash: { type: String, required: true, unique: true },
    expiraEn: { type: Date, required: true },
    revocadoEn: { type: Date },
  },
  { timestamps: true }
);

esquemaTokenRefresco.index({ expiraEn: 1 }, { expireAfterSeconds: 0 });
esquemaTokenRefresco.index({ usuario: 1 });

module.exports = mongoose.model('TokenRefresco', esquemaTokenRefresco);
