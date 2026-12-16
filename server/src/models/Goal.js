import mongoose from 'mongoose'

const goalSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    contributions: [{ amount: Number, date: Date }],
    name: { type: String, required: true, trim: true },
    targetAmount: { type: Number, required: true, min: 0 },
    currentAmount: { type: Number, default: 0, min: 0 },
    deadline: { type: Date },
  },
  { timestamps: true, optimisticConcurrency: true },
)

export default mongoose.model('Goal', goalSchema)
