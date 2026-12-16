import mongoose from 'mongoose'
const schema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    kind: { type: String, enum: ['expense', 'income'], required: true },
    frequency: { type: String, enum: ['weekly', 'monthly', 'yearly'], required: true },
    start: { type: String, required: true },
    end: String,
    next: String,
    status: { type: String, enum: ['active', 'paused', 'stopped'], default: 'active' },
    template: {
      amount: Number,
      category: String,
      source: String,
      description: String,
      paymentMode: String,
    },
  },
  { timestamps: true, optimisticConcurrency: true },
)
schema.index({ status: 1, next: 1 })
export default mongoose.model('Schedule', schema)
