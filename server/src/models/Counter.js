import mongoose from 'mongoose'

const counterSchema = new mongoose.Schema({ _id: String, value: { type: Number, default: 0 } })
const Counter = mongoose.model('Counter', counterSchema)

// Real orders start at MC-10001. Numbers are never reused, but a failed checkout can leave a gap.
export async function nextOrderNumber() {
  const { value } = await Counter.findOneAndUpdate({ _id: 'order' }, { $inc: { value: 1 } }, { upsert: true, returnDocument: 'after' })
  return `MC-${10000 + value}`
}
