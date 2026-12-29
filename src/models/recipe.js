import { Schema, model } from 'mongoose';

const recipeIngredientSchema = new Schema({
  id: {
    type: String,
    ref: 'ingredient',
    required: true,
  },
  measure: {
    type: String,
    required: true,
  },
});

const recipeSchema = new Schema(
  {
    title: { type: String, required: true },
    category: { type: String, required: true },
    owner: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    area: {
      type: String,
      // required: true
    },
    instructions: { type: String, required: true },
    description: { type: String, required: true },
    thumb: {
      type: String,
      default: null,
      required: false,
    },
    time: { type: Number, required: true, min: 1 },
    ingredients: {
      type: [recipeIngredientSchema],
      required: true,
    },
    calories: { type: Number, default: null },
    favoritesCount: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

//-1 — від більшого значення до меншого.
recipeSchema.index({ favoritesCount: -1, _id: -1 });
// 1 - від найшвидшого до найдовшого
recipeSchema.index({ time: 1, _id: -1 });
recipeSchema.index({ createdAt: -1, _id: -1 });
// _id додала щоб гарантувати стабільний порядок документів, які мають однакове значення поля сортування
// Оновлюємо індекс полем owner, щоб пришвидшити пошук рецептів за власником
recipeSchema.index({ owner: 1 });
recipeSchema.index({ category: 1 });

export const Recipe = model('Recipe', recipeSchema);
