import createHttpError from 'http-errors';
import { Recipe } from '../models/recipe.js';
import {
  deleteFileFromCloudinary,
  saveFileToCloudinary,
} from '../utils/saveFileToCloudinary.js';

const sortOptions = {
  popular: { favoritesCount: -1 },
  newest: { createdAt: -1 },
  quickest: { cookingTime: 1 },
  longest: { cookingTime: -1 },
};

export const getRecipes = async (req, res) => {
  const {
    page = 1,
    perPage = 10,
    category,
    search,
    ingredient,
    sortBy,
  } = req.query;

  const sort = sortOptions[sortBy] || { createdAt: -1 };
  // Створюємо фільтр
  const filter = {};
  // Фільтрація за категорією
  if (category) {
    filter.category = category;
  }
  // Фільтрація за інгредієнтом
  if (ingredient) {
    filter['ingredients.id'] = ingredient;
  }
  // Пошук за назвою та описом рецепта
  if (search) {
    filter.$or = [
      {
        title: {
          $regex: RegExp.escape(search),
          $options: 'i',
        },
      },
      {
        description: {
          $regex: RegExp.escape(search),
          $options: 'i',
        },
      },
    ];
  }

  const skip = (Number(page) - 1) * Number(perPage);

  const [recipesRow, totalItems] = await Promise.all([
    Recipe.find(filter).sort(sort).skip(skip).limit(Number(perPage)).lean(),
    Recipe.countDocuments(filter),
  ]);

  let favoriteIds = new Set();

  if (req.user) {
    const favorites = await Favorite.find({
      userId: req.user._id,
      recipeId: { $in: recipesRow.map((recipe) => recipe._id) },
    }).select('recipeId');

    favoriteIds = new Set(
      favorites.map((favorite) => favorite.recipeId.toString()),
    );
  }

  // recipes with favorites:
  const recipes = recipesRow.map((recipe) => ({
    ...recipe,
    isFavorite: favoriteIds.has(recipe._id.toString()),
  }));
  const totalPages = Math.ceil(totalItems / Number(perPage));

  res.status(200).json({
    page: Number(page),
    perPage: Number(perPage),
    totalItems,
    totalPages,
    recipes,
  });
};

export const getMyRecipes = async (req, res) => {
  const {
    page = 1,
    perPage = 10,
    category,
    search,
    ingredient,
    sortBy,
  } = req.query;

  const sort = sortOptions[sortBy] || { createdAt: -1 };

  // Створюємо фільтр для користувача
  const filter = { owner: req.user._id };
  // Фільтрація за категорією
  if (category) {
    filter.category = category;
  }
  if (ingredient) {
    filter['ingredients.id'] = ingredient;
  }
  // Пошук за назвою та описом рецепта
  if (search) {
    filter.$or = [
      {
        title: {
          $regex: RegExp.escape(search),
          $options: 'i',
        },
      },
      {
        description: {
          $regex: RegExp.escape(search),
          $options: 'i',
        },
      },
    ];
  }

  const skip = (page - 1) * perPage;

  const [recipes, totalItems] = await Promise.all([
    Recipe.find(filter).sort(sort).skip(skip).limit(Number(perPage)).lean(),
    Recipe.countDocuments(filter),
  ]);

  const totalPages = Math.ceil(totalItems / perPage);

  res.status(200).json({
    page: Number(page),
    perPage: Number(perPage),
    totalItems,
    totalPages,
    recipes,
  });
};

// Отримати одного рецепта за id
export const getRecipeById = async (req, res) => {
  const { recipeId } = req.params;

  const recipe = await Recipe.findOne({
    _id: recipeId,
  });

  if (!recipe) {
    throw createHttpError(404, 'Recipe not found');
  }

  let isFavorite = false;

  if (req.user) {
    const favorite = await Favorite.exists({
      userId: req.user._id,
      recipeId: recipe._id,
    });

    isFavorite = Boolean(favorite);
  }

  res.status(200).json({
    ...recipe.toObject(),
    isFavorite,
  });
};

//контролер читає дані з req.body і створює документ через Recipe.create(...)
export const createRecipe = async (req, res) => {
  const recipeId = new Types.ObjectId();

  let uploadedFile = null;
  let thumb = null;

  // 1. Завантажуємо фотографію
  if (req.file) {
    uploadedFile = await saveFileToCloudinary(
      req.file.buffer,
      recipeId.toString(),
      'resipe',
    );
    thumb = uploadedFile.secure_url;
  }
  // 2. Створюємо рецепт
  let recipe;

  try {
    recipe = await Recipe.create({
      ...req.body,
      _id: recipeId,
      thumb,
      // Додаємо властивість userId
      owner: req.user._id,
    });
  } catch (error) {
    // 3. Якщо створення рецепта не вдалося — видаляємо фото
    if (uploadedFile?.public_id) {
      try {
        const result = await deleteFileFromCloudinary(uploadedFile.public_id);

        if (result.result !== 'ok') {
          console.error('Cloudinary cleanup warning:', result);
        }
      } catch (deleteError) {
        console.error(
          'Failed to delete uploaded image from Cloudinary:',
          deleteError,
        );
      }
    }

    // 4. Передаємо початкову помилку далі
    throw error;
  }
  res.status(201).json(recipe);
};

export const updateRecipe = async (req, res) => {
  const { recipeId } = req.params;

  const recipe = await Recipe.findOneAndUpdate(
    // Шукаємо по id рецепта і по id користувача, щоб не можна було оновити чужого рецепта
    { _id: recipeId, owner: req.user._id },
    req.body,
    { returnDocument: 'after' }, // повертаємо оновлений документ
  );

  if (!recipe) {
    throw createHttpError(404, 'Recipe not found');
  }
  res.status(200).json(recipe);
};

//Колекція Favorite

import mongoose, { Types } from 'mongoose';
import { Favorite } from '../models/favorites.js';

export const addToFavorites = async (req, res) => {
  const { recipeId } = req.params;
  const userId = req.user._id;

  const session = await mongoose.startSession();
  //mongoose.startSession() створює сесію MongoDB, яка дозволяє об'єднати кілька операцій у транзакцію та гарантувати, що всі вони виконаються успішно або всі будуть скасовані у разі помилки.
  try {
    let updatedRecipe;
    //З транзакцією MongoDB скасує всі зміни, якщо одна з операцій завершиться помилкою.
    await session.withTransaction(async () => {
      // Перевіряємо існування рецепта
      const recipe = await Recipe.findById(recipeId).session(session);

      if (!recipe) {
        throw createHttpError(404, 'Recipe not found');
      }

      // Додаємо рецепт до улюблених
      await Favorite.create([{ userId, recipeId }], { session });

      // Збільшуємо лічильник популярності
      updatedRecipe = await Recipe.findOneAndUpdate(
        { _id: recipeId },
        { $inc: { favoritesCount: 1 } },
        { new: true, session },
      );
    });

    res.status(201).json({
      message: 'Recipe added to favorites',
      favoritesCount: updatedRecipe.favoritesCount,
    });
  } catch (error) {
    // Перевіряємо порушення унікального індексу
    if (error.code === 11000) {
      throw createHttpError(409, 'Recipe is already in favorites');
    }

    throw error;
  } finally {
    await session.endSession();
  }
};

export const removeFromFavorites = async (req, res) => {
  const { recipeId } = req.params;
  const userId = req.user._id;

  const session = await mongoose.startSession();

  try {
    let updatedRecipe;
    //З транзакцією MongoDB скасує всі зміни, якщо одна з операцій завершиться помилкою.
    await session.withTransaction(async () => {
      // Видаляємо рецепт зі списку улюблених
      const favorite = await Favorite.findOneAndDelete({
        userId,
        recipeId,
      }).session(session);

      if (!favorite) {
        throw createHttpError(404, 'Favorite not found');
      }

      // Зменшуємо лічильник популярності
      updatedRecipe = await Recipe.findOneAndUpdate(
        {
          _id: recipeId,
          // Перевіряємо, що favoritesCount більше 0, щоб уникнути негативного значення
          favoritesCount: { $gt: 0 },
        },
        { $inc: { favoritesCount: -1 } },
        { new: true, session },
      );

      if (!updatedRecipe) {
        throw createHttpError(404, 'Recipe not found');
      }
    });

    res.status(200).json({
      message: 'Recipe removed from favorites',
      favoritesCount: updatedRecipe.favoritesCount,
    });
  } finally {
    await session.endSession();
  }
};

export const getFavorites = async (req, res) => {
  const userId = req.user._id;
  const { page = 1, perPage = 10, category, ingredient, sortBy } = req.query;
  const skip = (Number(page) - 1) * Number(perPage);
  const sort = sortOptions[sortBy] || { createdAt: -1 };

  // Отримуємо ID улюблених рецептів користувача
  const favoriteIds = await Favorite.find({ userId }).distinct('recipeId');

  // Формуємо фільтр. $in дозволяє знайти рецепти, _id яких є у цьому списку
  const filter = {
    _id: { $in: favoriteIds },
  };
  // Фільтрація за категорією
  if (category) {
    filter.category = category;
  }
  // Фільтрація за інгредієнтом
  if (ingredient) {
    filter['ingredients.id'] = ingredient;
  }
  // Отримуємо рецепти з пагінацією та загальною кількістю
  const [recipes, totalItems] = await Promise.all([
    Recipe.find(filter).sort(sort).skip(skip).limit(Number(perPage)).lean(),

    Recipe.countDocuments(filter),
  ]);

  const totalPages = Math.ceil(totalItems / Number(perPage));

  res.status(200).json({
    page: Number(page),
    perPage: Number(perPage),
    totalItems,
    totalPages,
    recipes: recipes.map((recipe) => ({
      ...recipe,
      isFavorite: true,
    })),
  });
};

export const deleteRecipe = async (req, res) => {
  const { recipeId } = req.params;
  const userId = req.user._id;

  const session = await mongoose.startSession();

  try {
    let recipe;

    await session.withTransaction(async () => {
      // Видаляємо рецепт власника
      recipe = await Recipe.findOneAndDelete({
        _id: recipeId,
        owner: userId,
      }).session(session);

      if (!recipe) {
        throw createHttpError(404, 'Recipe not found');
      }

      // Видаляємо всі записи про цей рецепт з улюблених
      await Favorite.deleteMany({ recipeId }).session(session);
    });

    res.status(200).json(recipe);
  } finally {
    await session.endSession();
  }
};
