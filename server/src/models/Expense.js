import mongoose from 'mongoose'

const expenseSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    date: { type: Date, required: true, index: true },
    category: {
      type: String,
      required: true,
      index: true,
    },
    operationId: { type: String, select: false },
    digest: { type: String, select: false },
    amount: { type: Number, required: true, min: 0 },
    description: { type: String, trim: true, default: '' },
    isRecurring: { type: Boolean, default: false },
    receiptImage: { type: String },
    paymentMode: {
      type: String,
      enum: ['Cash', 'Card', 'UPI', 'Net Banking', 'Wallet', 'Other'],
      default: 'Cash',
    },
    tags: [{ type: String, trim: true }],
  },
  { timestamps: true, optimisticConcurrency: true },
)

expenseSchema.index({ userId: 1, date: -1 })
expenseSchema.index({ userId: 1, category: 1 })
expenseSchema.index({ userId: 1, amount: 1 })
expenseSchema.index(
  { description: 'text', tags: 'text' },
  { weights: { description: 10, tags: 5 }, name: 'expense_text_search' },
)

expenseSchema.index(
  { userId: 1, operationId: 1 },
  { unique: true, partialFilterExpression: { operationId: { $type: 'string' } } },
)
expenseSchema.index({ userId: 1, date: -1, createdAt: -1, _id: -1 })
export default mongoose.model('Expense', expenseSchema)
