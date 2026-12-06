const QRCode = require('qrcode');

const generarImagenQr = (contenido) => QRCode.toDataURL(contenido, { errorCorrectionLevel: 'M', margin: 2 });

module.exports = { generarImagenQr };
