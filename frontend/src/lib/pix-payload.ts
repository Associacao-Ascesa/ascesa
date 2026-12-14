// Gerador de BR Code (PIX estático) — EMV® QRCPS-MPM do Banco Central.
//
// O QR Code do PIX não contém a chave crua: contém um payload TLV com a
// Merchant Account Information (GUI br.gov.bcb.pix + chave), nome/cidade do
// recebedor, moeda e um CRC16-CCITT no final. Sem esse payload o app do banco
// lê apenas um texto e não abre o pagamento.
//
// Este gerador produz o QR ESTÁTICO: sem valor (campo 54) e com txid `***`.
// Quem define o valor da doação é o doador, no próprio app do banco.
//
// Client + server, sem dependências. Validação da chave (formato/dígitos) fica
// em `pix-key.ts`; aqui só normalizamos para o formato que o BR Code exige.

import { normalizePixKey, type PixKeyType } from './pix-key'

export type PixPayloadInput = {
  keyType: PixKeyType
  key: string
  receiverName: string
  receiverCity: string
  /** Valor opcional (PIX com valor). Doações usam QR estático, sem valor. */
  amount?: number | string
  /** Identificador da transação. Estático usa `***`. */
  txid?: string
}

export type PixPayloadData = Pick<
  PixPayloadInput,
  'keyType' | 'key' | 'receiverName' | 'receiverCity'
>

const MAX_NAME = 25
const MAX_CITY = 15
const MAX_TXID = 25
const STATIC_TXID = '***'

function tlv(id: string, value: string): string {
  return id + String(value.length).padStart(2, '0') + value
}

// CRC16-CCITT (poly 0x1021, init 0xFFFF, sem reflexão) exigido pelo campo 63.
function crc16(payload: string): string {
  let crc = 0xffff
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0')
}

// O BR Code só aceita ASCII: remove acentos e caracteres especiais, colapsa
// espaços e respeita o limite de cada campo (nome 25, cidade 15).
function toEmvText(value: string, maxLength: number): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength)
}

function toAmount(value: number | string | undefined): string | null {
  if (value === undefined || value === '') return null
  const amount = Number(value)
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Valor do PIX inválido')
  }
  return amount.toFixed(2)
}

function toTxId(value: string | undefined): string {
  const alphanumeric = (value ?? '').replace(/[^A-Za-z0-9]/g, '').slice(0, MAX_TXID)
  return alphanumeric || STATIC_TXID
}

/**
 * Converte a chave persistida (sem máscara) para o formato aceito no BR Code:
 * CPF/CNPJ só dígitos, telefone em E.164 (`+55...`), e-mail/EVP minúsculos.
 */
export function pixKeyToBrCode(type: PixKeyType, key: string): string {
  const normalized = normalizePixKey(type, key)
  if (type !== 'PHONE') return normalized

  const digits = normalized.replace(/\D/g, '')
  const local = digits.startsWith('55') && digits.length > 11 ? digits.slice(2) : digits
  return `+55${local}`
}

export function buildPixPayload({
  keyType,
  key,
  receiverName,
  receiverCity,
  amount,
  txid,
}: PixPayloadInput): string {
  const keyValue = pixKeyToBrCode(keyType, key)
  if (!keyValue) throw new Error('Chave PIX vazia')

  const merchantName = toEmvText(receiverName, MAX_NAME)
  const merchantCity = toEmvText(receiverCity, MAX_CITY)
  if (!merchantName || !merchantCity) {
    throw new Error('Nome e cidade do recebedor são obrigatórios')
  }

  const amountValue = toAmount(amount)
  const merchantAccount = tlv('00', 'br.gov.bcb.pix') + tlv('01', keyValue)

  const payload = [
    tlv('00', '01'),
    tlv('26', merchantAccount),
    tlv('52', '0000'),
    tlv('53', '986'),
    amountValue ? tlv('54', amountValue) : '',
    tlv('58', 'BR'),
    tlv('59', merchantName),
    tlv('60', merchantCity),
    tlv('62', tlv('05', toTxId(txid))),
    '6304',
  ].join('')

  return payload + crc16(payload)
}
