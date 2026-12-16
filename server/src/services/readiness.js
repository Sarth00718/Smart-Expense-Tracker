import mongoose from 'mongoose'
import { models } from './ledger.js'
export let writable = false
export async function checkIndexes() {
  writable = false
  if (mongoose.connection.readyState !== 1) return
  for (const model of Object.values(models)) {
    await model.init()
    const indexes = await model.listIndexes()
    if (
      !indexes.some(
        (i) =>
          i.unique &&
          Object.keys(i.key).length === 2 &&
          i.key.userId === 1 &&
          i.key.operationId === 1 &&
          i.partialFilterExpression?.operationId?.$type === 'string',
      )
    )
      throw Error('Operation index required')
  }
  writable = true
}
