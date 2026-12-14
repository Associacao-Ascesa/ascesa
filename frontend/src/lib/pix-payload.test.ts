import assert from 'node:assert/strict'
import test from 'node:test'
import { buildPixPayload } from './pix-payload'

test('reproduz o exemplo oficial do manual do BR Code (BCB)', () => {
  const payload = buildPixPayload({
    keyType: 'EVP',
    key: '123e4567-e12b-12d1-a456-426655440000',
    receiverName: 'Fulano de Tal',
    receiverCity: 'BRASILIA',
  })

  assert.equal(
    payload,
    '00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D'
  )
})

test('gera o BR Code do seed com a chave CNPJ mascarada normalizada', () => {
  const payload = buildPixPayload({
    keyType: 'CNPJ',
    key: '12.345.678/0001-99',
    receiverName: 'Associação Ascesa',
    receiverCity: 'São Paulo',
  })

  assert.equal(
    payload,
    '00020126360014br.gov.bcb.pix0114123456780001995204000053039865802BR5917Associacao Ascesa6009Sao Paulo62070503***63047828'
  )
})

test('telefone vira E.164 com +55 no payload', () => {
  const payload = buildPixPayload({
    keyType: 'PHONE',
    key: '(13) 99194-8299',
    receiverName: 'Ascesa',
    receiverCity: 'Guarujá',
  })

  assert.match(payload, /^00020126360014br\.gov\.bcb\.pix0114\+5513991948299/)
  assert.match(payload, /6007Guaruja/)
  assert.match(payload, /6304[0-9A-F]{4}$/)
})

test('remove acentos e respeita os limites de nome e cidade', () => {
  const payload = buildPixPayload({
    keyType: 'CNPJ',
    key: '12345678000199',
    receiverName: 'Associação Ascesa',
    receiverCity: 'São Paulo com um nome bem maior',
  })

  assert.match(payload, /5917Associacao Ascesa/)
  assert.match(payload, /6015Sao Paulo com u/)
})

test('inclui valor e txid quando informados', () => {
  const payload = buildPixPayload({
    keyType: 'EMAIL',
    key: 'Doacoes@Ascesa.org',
    receiverName: 'Ascesa',
    receiverCity: 'Guaruja',
    amount: '25.5',
    txid: 'doacao-123',
  })

  assert.match(payload, /0118doacoes@ascesa\.org/)
  assert.match(payload, /540525\.50/)
  assert.match(payload, /62130509doacao123/)
  assert.match(payload, /6304[0-9A-F]{4}$/)
})

test('rejeita chave, nome ou cidade vazios', () => {
  assert.throws(
    () =>
      buildPixPayload({
        keyType: 'CNPJ',
        key: ' ',
        receiverName: 'Ascesa',
        receiverCity: 'Guaruja',
      }),
    /Chave PIX vazia/
  )

  assert.throws(
    () =>
      buildPixPayload({
        keyType: 'CNPJ',
        key: '12345678000199',
        receiverName: '   ',
        receiverCity: 'Guaruja',
      }),
    /Nome e cidade/
  )
})
