import { ledger } from './ledgerController.js'
export const {
  list: getAllIncome,
  add: createIncome,
  edit: updateIncome,
  remove: deleteIncome,
  summary: getSummary,
  labels: getSources,
} = ledger('income')
