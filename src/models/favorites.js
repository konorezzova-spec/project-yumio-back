import { model, Schema } from 'mongoose';

export const favoriteSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    recipeId: {
      type: Schema.Types.ObjectId,
      ref: 'Recipe',
      required: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

//Це складений унікальний індекс.
// Він гарантує, що один користувач не зможе додати один і той самий рецепт до улюблених двічі.
favoriteSchema.index({ userId: 1, recipeId: 1 }, { unique: true });

export const Favorite = model('Favorite', favoriteSchema);
