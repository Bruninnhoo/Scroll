import { S3Client } from '@aws-sdk/client-s3'
import { GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { randomUUID } from 'node:crypto'
import { AppError } from './errors.js'

const PUT_TTL = 15 * 60 // RF-U01
const GET_TTL = 8 * 60 * 60 // RF-U03

const bucket = process.env.R2_BUCKET
const endpoint = process.env.R2_ENDPOINT

// Sem credenciais (dev sem MinIO) o módulo fica inerte: presignGet devolve null.
const client =
  bucket && endpoint && process.env.R2_ACCESS_KEY_ID
    ? new S3Client({
        region: process.env.R2_REGION ?? 'auto',
        endpoint,
        forcePathStyle: true, // MinIO; R2 também aceita
        credentials: {
          accessKeyId: process.env.R2_ACCESS_KEY_ID,
          secretAccessKey: process.env.R2_SECRET_ACCESS_KEY ?? '',
        },
      })
    : null

/** `subfolder/uuid.ext`; extensão vem do nome original. */
export function buildKey(subfolder: string, filename: string) {
  const ext = filename.includes('.') ? filename.slice(filename.lastIndexOf('.')).toLowerCase() : ''
  return `${subfolder}/${randomUUID()}${ext}`
}

export async function presignPut(key: string, contentType: string) {
  if (!client) throw new AppError(503, 'Armazenamento de arquivos não configurado', 'storage_unavailable')
  return getSignedUrl(client, new PutObjectCommand({ Bucket: bucket, Key: key, ContentType: contentType }), {
    expiresIn: PUT_TTL,
  })
}

/** C18: URL derivada da chave a cada resposta, nunca persistida. */
export async function presignGet(key: string | null | undefined) {
  if (!key || !client) return null
  return getSignedUrl(client, new GetObjectCommand({ Bucket: bucket, Key: key }), { expiresIn: GET_TTL })
}
