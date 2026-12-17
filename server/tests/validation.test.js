import test from 'node:test'
import assert from 'node:assert/strict'
import { z } from 'zod'
import { validateBody } from '../middleware/validate.js'
import { hasValidDeliveryAddress, haversineKm } from '../utils/deliveryAreaCheck.js'

test('validateBody rejects invalid payload with 400 and passes valid payload', () => {
  const schema = z.object({ name: z.string().min(2) })
  const middleware = validateBody(schema)

  let statusCode = null
  let jsonBody = null
  let nextCalled = false

  const res = {
    status(code) {
      statusCode = code
      return this
    },
    json(body) {
      jsonBody = body
      return this
    },
  }

  middleware({ body: { name: 'A' } }, res, () => {
    nextCalled = true
  })
  assert.equal(statusCode, 400)
  assert.equal(jsonBody.success, false)
  assert.equal(nextCalled, false)

  const reqOk = { body: { name: 'Dharampeth' } }
  middleware(reqOk, res, () => {
    nextCalled = true
  })
  assert.equal(nextCalled, true)
  assert.equal(reqOk.body.name, 'Dharampeth')
})

test('hasValidDeliveryAddress rejects bare placeholders and accepts full Nagpur addresses', () => {
  const zones = [{ name: 'Dharampeth', pincode: '440010' }]
  assert.equal(hasValidDeliveryAddress('Dharampeth, Nagpur', 'Dharampeth', zones), false)
  assert.equal(hasValidDeliveryAddress('Flat 204, Khare Town, Dharampeth, Nagpur', 'Dharampeth', zones), true)
})

test('haversineKm computes distance accurately', () => {
  const dist = haversineKm(21.1422, 79.0626, 21.1445, 79.0819)
  assert.ok(dist > 1.5 && dist < 3.0)
})
