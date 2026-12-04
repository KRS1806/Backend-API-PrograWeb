const ZONA_HORARIA = 'America/Costa_Rica';

const formateadorFecha = new Intl.DateTimeFormat('es-CR', {
  dateStyle: 'full',
  timeStyle: 'short',
  timeZone: ZONA_HORARIA,
});

const CARACTERES_HTML = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

const escaparHtml = (texto) => String(texto).replace(/[&<>"']/g, (caracter) => CARACTERES_HTML[caracter]);

const describirEvento = (evento) => ({
  nombre: evento.nombre,
  fecha: formateadorFecha.format(evento.fecha),
  lugar: `${evento.ubicacion.direccion}, ${evento.ubicacion.ciudad}`,
});

const envolverHtml = (contenido) => `
<div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; color: #222;">
  <h2 style="color: #4f46e5;">EventHub</h2>
  ${contenido}
  <p style="color: #888; font-size: 12px; margin-top: 32px;">Este es un mensaje automático de EventHub.</p>
</div>`;

const botonHtml = (enlace, texto) =>
  `<p><a href="${escaparHtml(enlace)}" style="background: #4f46e5; color: #fff; padding: 12px 20px; border-radius: 6px; text-decoration: none;">${escaparHtml(texto)}</a></p>`;

const detalleEventoHtml = ({ nombre, fecha, lugar }) =>
  `<p><strong>${escaparHtml(nombre)}</strong><br>${escaparHtml(fecha)}<br>${escaparHtml(lugar)}</p>`;

const detalleEventoTexto = ({ nombre, fecha, lugar }) => `${nombre}\n${fecha}\n${lugar}`;

const plantillaVerificacionCorreo = ({ nombre, enlace, vigencia }) => ({
  asunto: 'Verifica tu correo electrónico',
  html: envolverHtml(`
    <p>Hola ${escaparHtml(nombre)}, gracias por registrarte.</p>
    <p>Confirma tu correo para activar tu cuenta. El enlace es válido por ${escaparHtml(vigencia)} y solo puede usarse una vez.</p>
    ${botonHtml(enlace, 'Verificar correo')}`),
  texto: `Hola ${nombre}, gracias por registrarte.\nConfirma tu correo con este enlace (válido por ${vigencia}, un solo uso):\n${enlace}`,
});

const plantillaRecuperacionContrasena = ({ nombre, enlace, vigencia }) => ({
  asunto: 'Restablece tu contraseña',
  html: envolverHtml(`
    <p>Hola ${escaparHtml(nombre)}, recibimos una solicitud para restablecer tu contraseña.</p>
    <p>El enlace es válido por ${escaparHtml(vigencia)} y solo puede usarse una vez. Si no fuiste tú, ignora este mensaje.</p>
    ${botonHtml(enlace, 'Restablecer contraseña')}`),
  texto: `Hola ${nombre}, recibimos una solicitud para restablecer tu contraseña.\nUsa este enlace (válido por ${vigencia}, un solo uso):\n${enlace}\nSi no fuiste tú, ignora este mensaje.`,
});

const plantillaReservaConfirmada = ({ nombre, evento, codigoEntrada }) => {
  const detalle = describirEvento(evento);
  return {
    asunto: `Reservación confirmada: ${detalle.nombre}`,
    html: envolverHtml(`
      <p>Hola ${escaparHtml(nombre)}, tu reservación fue confirmada.</p>
      ${detalleEventoHtml(detalle)}
      <p>Código de tu entrada: <strong>${escaparHtml(codigoEntrada)}</strong></p>`),
    texto: `Hola ${nombre}, tu reservación fue confirmada.\n${detalleEventoTexto(detalle)}\nCódigo de tu entrada: ${codigoEntrada}`,
  };
};

const plantillaReservaCancelada = ({ nombre, evento }) => {
  const detalle = describirEvento(evento);
  return {
    asunto: `Reservación cancelada: ${detalle.nombre}`,
    html: envolverHtml(`
      <p>Hola ${escaparHtml(nombre)}, tu reservación fue cancelada y tu entrada ya no es válida.</p>
      ${detalleEventoHtml(detalle)}`),
    texto: `Hola ${nombre}, tu reservación fue cancelada y tu entrada ya no es válida.\n${detalleEventoTexto(detalle)}`,
  };
};

const plantillaRecordatorioEvento = ({ nombre, evento }) => {
  const detalle = describirEvento(evento);
  return {
    asunto: `Recordatorio: ${detalle.nombre} es pronto`,
    html: envolverHtml(`
      <p>Hola ${escaparHtml(nombre)}, te recordamos que tienes un evento próximo.</p>
      ${detalleEventoHtml(detalle)}`),
    texto: `Hola ${nombre}, te recordamos que tienes un evento próximo.\n${detalleEventoTexto(detalle)}`,
  };
};

module.exports = {
  plantillaVerificacionCorreo,
  plantillaRecuperacionContrasena,
  plantillaReservaConfirmada,
  plantillaReservaCancelada,
  plantillaRecordatorioEvento,
};
