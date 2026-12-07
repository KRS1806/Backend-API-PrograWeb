require('dotenv').config({ quiet: true });

const variablesObligatorias = ['MONGODB_URI', 'JWT_SECRETO'];
const variablesObligatoriasEnProduccion = [
  'RESEND_API_KEY',
  'GOOGLE_CLIENT_ID',
  'AWS_REGION',
  'AWS_ACCESS_KEY_ID',
  'AWS_SECRET_ACCESS_KEY',
  'S3_BUCKET',
  'REPORTES_URL',
  'REPORTES_CLAVE_API',
];

const validarVariablesObligatorias = () => {
  const requeridas =
    process.env.NODE_ENV === 'production'
      ? [...variablesObligatorias, ...variablesObligatoriasEnProduccion]
      : variablesObligatorias;
  const faltantes = requeridas.filter((nombre) => !process.env[nombre]);
  if (faltantes.length > 0) {
    throw new Error(`Faltan variables de entorno: ${faltantes.join(', ')}`);
  }
};

const entorno = {
  ambiente: process.env.NODE_ENV || 'development',
  puerto: Number(process.env.PORT) || 3000,
  mongodbUri: process.env.MONGODB_URI,
  origenesPermitidos: (process.env.CORS_ORIGINS || 'http://localhost:5173').split(','),
  esProduccion: process.env.NODE_ENV === 'production',
  jwtSecreto: process.env.JWT_SECRETO,
  jwtExpiracionAcceso: process.env.JWT_EXPIRACION_ACCESO || '15m',
  diasExpiracionRefresco: Number(process.env.DIAS_EXPIRACION_REFRESCO) || 7,
  googleClientId: process.env.GOOGLE_CLIENT_ID,
  resendApiKey: process.env.RESEND_API_KEY,
  correoRemitente: process.env.CORREO_REMITENTE || 'EventHub <onboarding@resend.dev>',
  urlFrontend: process.env.URL_FRONTEND || 'http://localhost:5173',
  awsRegion: process.env.AWS_REGION,
  awsAccessKeyId: process.env.AWS_ACCESS_KEY_ID,
  awsSecretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  s3Bucket: process.env.S3_BUCKET,
  reportesUrl: process.env.REPORTES_URL,
  reportesClaveApi: process.env.REPORTES_CLAVE_API,
};

module.exports = { entorno, validarVariablesObligatorias };
