import { generateKeyPairSync, createPublicKey, sign, verify, createHash } from 'node:crypto'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = fileURLToPath(new URL('../', import.meta.url))
const secretDir = path.join(root, 'secrets', 'bisa')
const publicDir = path.join(root, 'frontend', 'public', 'bisa')
const privatePath = path.join(secretDir, 'private.key')
const publicPath = path.join(publicDir, 'public.pem')
const metadataPath = path.join(publicDir, 'key-info.json')
if ([privatePath, publicPath, metadataPath].some(existsSync)) {
  throw new Error('Ya existen archivos BISA. No se sobrescriben llaves; coordine cualquier rotación con el banco.')
}
const { privateKey, publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicExponent: 0x10001,
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  publicKeyEncoding: { type: 'spki', format: 'pem' },
})
const probe = Buffer.from('Delizia QUASAR key pair verification')
if (!verify('RSA-SHA256', probe, publicKey, sign('RSA-SHA256', probe, privateKey))) {
  throw new Error('El par de llaves no supera la verificación RS256')
}
const fingerprint = createHash('sha256').update(createPublicKey(publicKey).export({ type: 'spki', format: 'der' })).digest('hex')
mkdirSync(secretDir, { recursive: true })
mkdirSync(publicDir, { recursive: true })
writeFileSync(privatePath, privateKey, { flag: 'wx', mode: 0o600 })
writeFileSync(publicPath, publicKey, { flag: 'wx' })
writeFileSync(metadataPath, JSON.stringify({ algorithm: 'RSA', bits: 2048, signature: 'RS256', fingerprint, generatedAt: new Date().toISOString() }, null, 2) + '\n', { flag: 'wx' })
console.log('Par RSA 2048 generado y firma RS256 verificada. Pública: frontend/public/bisa/public.pem. Privada: secrets/bisa/private.key. SHA-256 (SPKI DER): ' + fingerprint)
