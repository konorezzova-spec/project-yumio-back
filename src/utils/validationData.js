import { Area } from '../models/area.js';
import { Categorie } from '../models/categorie.js';
import { Ingredient } from '../models/ingredient.js';

export let AREA_NAMES = [];
export let CATEGORY_NAMES = [];
export let INGREDIENT_NAMES = [];

export const loadValidationData = async () => {
  const [areas, categories, ingredients] = await Promise.all([
    Area.find().select('name -_id').lean(),
    Categorie.find().select('name -_id').lean(),
    Ingredient.find().select('name -_id').lean(),
  ]);

  AREA_NAMES = areas.map(({ name }) => name);
  CATEGORY_NAMES = categories.map(({ name }) => name);
  INGREDIENT_NAMES = ingredients.map(({ name }) => name);

  console.log('Validation data loaded successfully');
};
