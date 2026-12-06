const { S3Client, PutObjectCommand, GetObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const { entorno } = require('./entorno');

let clienteS3;

const obtenerClienteS3 = () => {
  clienteS3 ??= new S3Client({
    region: entorno.awsRegion,
    credentials: {
      accessKeyId: entorno.awsAccessKeyId,
      secretAccessKey: entorno.awsSecretAccessKey,
    },
  });
  return clienteS3;
};

const firmarSubida = ({ clave, tipoContenido, tamano, segundos }) =>
  getSignedUrl(
    obtenerClienteS3(),
    new PutObjectCommand({
      Bucket: entorno.s3Bucket,
      Key: clave,
      ContentType: tipoContenido,
      ContentLength: tamano,
    }),
    { expiresIn: segundos }
  );

const firmarLectura = ({ clave, segundos }) =>
  getSignedUrl(obtenerClienteS3(), new GetObjectCommand({ Bucket: entorno.s3Bucket, Key: clave }), {
    expiresIn: segundos,
  });

module.exports = { firmarSubida, firmarLectura };
