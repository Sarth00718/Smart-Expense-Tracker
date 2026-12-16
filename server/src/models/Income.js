import mongoose from 'mongoose'

const incomeSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    date: { type: Date, required: true, index: true },
    source: {
      type: String,
      required: true,
      index: true,
    },
    operationId: { type: String, select: false },
    digest: { type: String, select: false },
    amount: { type: Number, required: true, min: 0 },
    description: { type: String, trim: true, default: '' },
    isRecurring: { type: Boolean, default: false },
  },
  { timestamps: true, optimisticConcurrency: true },
)

incomeSchema.index({ userId: 1, date: -1 })
incomeSchema.index({ userId: 1, source: 1 })

incomeSchema.index(
  { userId: 1, operationId: 1 },
  { unique: true, partialFilterExpression: { operationId: { $type: 'string' } } },
)
incomeSchema.index({ userId: 1, date: -1, createdAt: -1, _id: -1 })
export default mongoose.model('Income', incomeSchema)
