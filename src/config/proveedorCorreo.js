const { Resend } = require('resend');
const { entorno } = require('./entorno');

let clienteResend;

const obtenerClienteResend = () => {
  clienteResend ??= new Resend(entorno.resendApiKey);
  return clienteResend;
};

const enviarConResend = async ({ para, asunto, html, texto }) => {
  const { error } = await obtenerClienteResend().emails.send({
    from: entorno.correoRemitente,
    to: para,
    subject: asunto,
    html,
    text: texto,
  });
  if (error) throw new Error(error.message);
};

// Solo para desarrollo local sin API key: permite copiar enlaces desde la consola
const simularEnvio = async ({ para, asunto, texto }) => {
  console.log(`[Correo simulado] Para: ${para}\nAsunto: ${asunto}\n${texto}`);
};

const enviarCorreo = (correo) => (entorno.resendApiKey ? enviarConResend(correo) : simularEnvio(correo));

module.exports = { enviarCorreo };
