const crypto = require('crypto');
const { firmarSubida, firmarLectura } = require('../config/proveedorAlmacenamiento');
const { errorProhibido } = require('../utils/errorApi');
const { ROLES, EXTENSIONES_POR_TIPO_IMAGEN, CARPETAS_ALMACENAMIENTO } = require('../utils/constantes');

const SEGUNDOS_VIGENCIA_SUBIDA = 5 * 60;
const SEGUNDOS_VIGENCIA_LECTURA = 15 * 60;

const generarUrlSubida = async ({ tipoContenido, tamano }) => {
  const extension = EXTENSIONES_POR_TIPO_IMAGEN[tipoContenido];
  const clave = `${CARPETAS_ALMACENAMIENTO.IMAGENES_EVENTOS}/${crypto.randomUUID()}.${extension}`;
  const url = await firmarSubida({ clave, tipoContenido, tamano, segundos: SEGUNDOS_VIGENCIA_SUBIDA });
  return { url, clave, expiraEnSegundos: SEGUNDOS_VIGENCIA_SUBIDA };
};

const generarUrlLectura = async (clave, usuario) => {
  const esReporte = clave.startsWith(`${CARPETAS_ALMACENAMIENTO.REPORTES}/`);
  if (esReporte && usuario.rol === ROLES.ASISTENTE) throw errorProhibido();

  const url = await firmarLectura({ clave, segundos: SEGUNDOS_VIGENCIA_LECTURA });
  return { url, clave, expiraEnSegundos: SEGUNDOS_VIGENCIA_LECTURA };
};

module.exports = { generarUrlSubida, generarUrlLectura };
