import { Router } from 'express';
import { celebrate } from 'celebrate';
import {
  getRecipes,
  getMyRecipes,
  getRecipeById,
  createRecipe,
  updateRecipe,
  deleteRecipe,
  getFavorites,
  addToFavorites,
  removeFromFavorites,
} from '../controllers/recipesController.js';
import {
  createRecipeSchema,
  getFavoritesSchema,
  getRecipesSchema,
  recipeIdParamSchema,
  updateRecipeSchema,
} from '../validations/recipesValidation.js';
import { authenticate } from '../middlewares/authenticate.js';
import { upload } from '../middlewares/multer.js';
import { optionalAuthenticate } from '../middlewares/optionalAuthenticate.js';
import { parseRecipeFormData } from '../middlewares/parseRecipeFormData.js';

const router = Router();

router.use('/me/recipes', authenticate);

router.get(
  '/recipes',
  optionalAuthenticate,
  celebrate(getRecipesSchema),
  getRecipes,
);
router.get(
  '/recipes/:recipeId',
  optionalAuthenticate,
  celebrate(recipeIdParamSchema),
  getRecipeById,
);

router.get('/me/recipes', celebrate(getRecipesSchema), getMyRecipes);
router.get(
  '/me/recipes/:recipeId',
  celebrate(recipeIdParamSchema),
  getRecipeById,
);
router.post(
  '/me/recipes',
  upload.single('thumb'),
  parseRecipeFormData,
  celebrate(createRecipeSchema),
  createRecipe,
);
router.patch(
  '/me/recipes/update/:recipeId',
  celebrate(updateRecipeSchema),
  updateRecipe,
);

router.get(
  '/favorites',
  authenticate,
  celebrate(getFavoritesSchema),
  getFavorites,
);
router.post(
  '/favorites/:recipeId',
  authenticate,
  celebrate(recipeIdParamSchema),
  addToFavorites,
);
router.delete(
  '/favorites/:recipeId',
  authenticate,
  celebrate(recipeIdParamSchema),
  removeFromFavorites,
);

router.delete(
  '/me/recipes/delete/:recipeId',
  authenticate,
  celebrate(recipeIdParamSchema),
  deleteRecipe,
);

export default router;
