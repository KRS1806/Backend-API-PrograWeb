const mongoose = require('mongoose');
const { ROLES, ESTADOS_USUARIO } = require('../utils/constantes');

const esquemaUsuario = new mongoose.Schema(
  {
    nombre: { type: String, required: [true, 'El nombre es obligatorio'], trim: true, maxlength: 100 },
    email: {
      type: String,
      required: [true, 'El correo electrónico es obligatorio'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    contrasenaHash: {
      type: String,
      select: false,
      required: [
        function sinCuentaGoogle() {
          return !this.googleId;
        },
        'El usuario debe tener contraseña o cuenta de Google',
      ],
    },
    googleId: { type: String, unique: true, sparse: true },
    rol: { type: String, enum: Object.values(ROLES), default: ROLES.ASISTENTE },
    estado: { type: String, enum: Object.values(ESTADOS_USUARIO), default: ESTADOS_USUARIO.ACTIVO },
    correoVerificado: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Usuario', esquemaUsuario);
