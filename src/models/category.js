import { model, Schema } from 'mongoose';

const categorySchema = new Schema({
  // _id: { type: Schema.Types.ObjectId },
  name: { type: String, required: true, unique: true },
});

export const Category = model('Category', categorySchema);
