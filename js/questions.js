// 4400問のデフォルト問題パック統合＆自作問題管理モジュール（全11ジャンル × 26詳細分野）
import { classifySubcategory, getSubcategories, getSubcategoryMeta } from './subcategories.js';
import { GENERAL_QUESTIONS } from './data/general.js';
import { GENERAL_EXT_QUESTIONS } from './data/general_ext.js';
import { GENERAL_EXP_QUESTIONS } from './data/general_exp.js';
import { GENERAL_PLUS_QUESTIONS } from './data/general_plus.js';
import { IT_QUESTIONS } from './data/it.js';
import { IT_EXT_QUESTIONS } from './data/it_ext.js';
import { IT_EXP_QUESTIONS } from './data/it_exp.js';
import { IT_PLUS_QUESTIONS } from './data/it_plus.js';
import { SCIENCE_QUESTIONS } from './data/science.js';
import { SCIENCE_EXT_QUESTIONS } from './data/science_ext.js';
import { SCIENCE_EXP_QUESTIONS } from './data/science_exp.js';
import { SCIENCE_PLUS_QUESTIONS } from './data/science_plus.js';
import { GEOGRAPHY_QUESTIONS } from './data/geography.js';
import { GEOGRAPHY_ADV_QUESTIONS } from './data/geography_adv.js';
import { HISTORY_QUESTIONS } from './data/history.js';
import { HISTORY_ADV_QUESTIONS } from './data/history_adv.js';
import { MUSIC_QUESTIONS } from './data/music.js';
import { MUSIC_ADV_QUESTIONS } from './data/music_adv.js';
import { CULTURE_QUESTIONS } from './data/culture.js';
import { CULTURE_EXT_QUESTIONS } from './data/culture_ext.js';
import { CULTURE_EXP_QUESTIONS } from './data/culture_exp.js';
import { CULTURE_PLUS_QUESTIONS } from './data/culture_plus.js';
import { FOOD_QUESTIONS } from './data/food.js';
import { FOOD_EXT_QUESTIONS } from './data/food_ext.js';
import { FOOD_EXP_QUESTIONS } from './data/food_exp.js';
import { FOOD_PLUS_QUESTIONS } from './data/food_plus.js';
import { SPORTS_QUESTIONS } from './data/sports.js';
import { SPORTS_EXT_QUESTIONS } from './data/sports_ext.js';
import { SPORTS_EXP_QUESTIONS } from './data/sports_exp.js';
import { SPORTS_PLUS_QUESTIONS } from './data/sports_plus.js';
import { ANIME_GAME_QUESTIONS } from './data/anime_game.js';
import { ANIME_GAME_EXT_QUESTIONS } from './data/anime_game_ext.js';
import { ANIME_GAME_EXP_QUESTIONS } from './data/anime_game_exp.js';
import { ANIME_GAME_PLUS_QUESTIONS } from './data/anime_game_plus.js';
import { ANIMALS_QUESTIONS } from './data/animals.js';
import { ANIMALS_EXT_QUESTIONS } from './data/animals_ext.js';
import { ANIMALS_EXP_QUESTIONS } from './data/animals_exp.js';
import { ANIMALS_PLUS_QUESTIONS } from './data/animals_plus.js';
import { LANGUAGE_QUESTIONS } from './data/language.js';
import { LANGUAGE_EXT_QUESTIONS } from './data/language_ext.js';
import { LANGUAGE_EXP_QUESTIONS } from './data/language_exp.js';
import { LANGUAGE_PLUS_QUESTIONS } from './data/language_plus.js';

export const CATEGORIES = [
  { id: 'all', label: 'すべてのジャンル', icon: '🎲' },
  { id: 'general', label: '雑学・一般常識', icon: '💡' },
  { id: 'it', label: 'IT・テクノロジー', icon: '💻' },
  { id: 'science', label: '科学・自然', icon: '🔬' },
  { id: 'geography', label: '地理', icon: '🗺️' },
  { id: 'history', label: '歴史', icon: '🏯' },
  { id: 'music', label: '音楽', icon: '🎵' },
  { id: 'culture', label: 'エンタメ・文化', icon: '🎬' },
  { id: 'food', label: '食べ物・料理', icon: '🍣' },
  { id: 'sports', label: 'スポーツ', icon: '⚽' },
  { id: 'anime_game', label: 'ゲーム・アニメ', icon: '🎮' },
  { id: 'animals', label: '動物・生き物', icon: '🐾' },
  { id: 'language', label: '言葉・漢字・ことわざ', icon: '📖' },
  { id: 'custom', label: '自作問題', icon: '✏️' },
];

export const DIFFICULTIES = [
  { id: 'all', label: 'すべての難易度（ミックス）', short: 'ミックス', icon: '🎯' },
  { id: 'easy', label: '初級（かんたん）', short: '初級', icon: '🟢' },
  { id: 'medium', label: '中級（ふつう）', short: '中級', icon: '🟡' },
  { id: 'hard', label: '上級（むずかしい）', short: '上級', icon: '🔴' },
  { id: 'expert', label: '超上級（鬼ムズ）', short: '超上級', icon: '🟣' },
];

export const ALL_DIFFICULTY_IDS = ['easy', 'medium', 'hard', 'expert'];

export function normalizeDifficultyList(selection) {
  if (Array.isArray(selection)) {
    const valid = ALL_DIFFICULTY_IDS.filter((id) => selection.includes(id));
    return valid.length > 0 ? valid : [...ALL_DIFFICULTY_IDS];
  }
  if (typeof selection === 'string' && ALL_DIFFICULTY_IDS.includes(selection)) {
    return [selection];
  }
  return [...ALL_DIFFICULTY_IDS];
}

export const DEFAULT_QUESTIONS = [
  ...GENERAL_QUESTIONS,
  ...GENERAL_EXT_QUESTIONS,
  ...GENERAL_EXP_QUESTIONS,
  ...GENERAL_PLUS_QUESTIONS,
  ...IT_QUESTIONS,
  ...IT_EXT_QUESTIONS,
  ...IT_EXP_QUESTIONS,
  ...IT_PLUS_QUESTIONS,
  ...SCIENCE_QUESTIONS,
  ...SCIENCE_EXT_QUESTIONS,
  ...SCIENCE_EXP_QUESTIONS,
  ...SCIENCE_PLUS_QUESTIONS,
  ...GEOGRAPHY_QUESTIONS,
  ...GEOGRAPHY_ADV_QUESTIONS,
  ...HISTORY_QUESTIONS,
  ...HISTORY_ADV_QUESTIONS,
  ...MUSIC_QUESTIONS,
  ...MUSIC_ADV_QUESTIONS,
  ...CULTURE_QUESTIONS,
  ...CULTURE_EXT_QUESTIONS,
  ...CULTURE_EXP_QUESTIONS,
  ...CULTURE_PLUS_QUESTIONS,
  ...FOOD_QUESTIONS,
  ...FOOD_EXT_QUESTIONS,
  ...FOOD_EXP_QUESTIONS,
  ...FOOD_PLUS_QUESTIONS,
  ...SPORTS_QUESTIONS,
  ...SPORTS_EXT_QUESTIONS,
  ...SPORTS_EXP_QUESTIONS,
  ...SPORTS_PLUS_QUESTIONS,
  ...ANIME_GAME_QUESTIONS,
  ...ANIME_GAME_EXT_QUESTIONS,
  ...ANIME_GAME_EXP_QUESTIONS,
  ...ANIME_GAME_PLUS_QUESTIONS,
  ...ANIMALS_QUESTIONS,
  ...ANIMALS_EXT_QUESTIONS,
  ...ANIMALS_EXP_QUESTIONS,
  ...ANIMALS_PLUS_QUESTIONS,
  ...LANGUAGE_QUESTIONS,
  ...LANGUAGE_EXT_QUESTIONS,
  ...LANGUAGE_EXP_QUESTIONS,
  ...LANGUAGE_PLUS_QUESTIONS,
];

const STORAGE_KEY = 'quiz_party_custom_questions_v1';

export function loadCustomQuestions() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidQuestion).map((q) => ({
      ...q,
      difficulty: normalizeDifficulty(q.difficulty),
    }));
  } catch {
    return [];
  }
}

export function saveCustomQuestions(questions) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(questions));
}

export function normalizeDifficulty(diff) {
  return diff === 'easy' || diff === 'medium' || diff === 'hard' || diff === 'expert' ? diff : 'medium';
}

export function isValidQuestion(q) {
  return (
    q &&
    typeof q.question === 'string' &&
    q.question.trim().length > 0 &&
    Array.isArray(q.choices) &&
    q.choices.length === 4 &&
    q.choices.every((c) => typeof c === 'string' && c.trim().length > 0) &&
    typeof q.answerIndex === 'number' &&
    q.answerIndex >= 0 &&
    q.answerIndex <= 3
  );
}

const CLASSIFIED_DEFAULTS = DEFAULT_QUESTIONS.map((q) => ({
  ...q,
  isCustom: false,
  subCategory: classifySubcategory(q),
}));

export function getAllQuestions() {
  const custom = loadCustomQuestions().map((q) => {
    const cat = q.category || 'custom';
    return {
      ...q,
      isCustom: true,
      category: cat,
      difficulty: normalizeDifficulty(q.difficulty),
      subCategory: classifySubcategory({ ...q, category: cat }),
    };
  });
  return [...custom, ...CLASSIFIED_DEFAULTS];
}

export function getQuestionsByFilter(categoryId = 'all', difficultySelection = 'all', subCategoryId = 'all') {
  let pool = getAllQuestions();
  if (categoryId === 'custom') {
    pool = pool.filter((q) => q.isCustom);
  } else if (categoryId !== 'all') {
    pool = pool.filter((q) => q.category === categoryId);
    if (subCategoryId && subCategoryId !== 'all') {
      pool = pool.filter((q) => q.subCategory === subCategoryId);
    }
  }

  if (Array.isArray(difficultySelection)) {
    const allowed = normalizeDifficultyList(difficultySelection);
    if (allowed.length < ALL_DIFFICULTY_IDS.length) {
      pool = pool.filter((q) => allowed.includes(q.difficulty));
    }
  } else if (difficultySelection && difficultySelection !== 'all') {
    pool = pool.filter((q) => q.difficulty === difficultySelection);
  }
  return pool;
}

/**
 * 出題用に問題と選択肢をシャッフルしたコピーを返す
 */
export function prepareQuizDeck(categoryId, difficultySelection, count, subCategoryId = 'all') {
  const pool = [...getQuestionsByFilter(categoryId, difficultySelection, subCategoryId)];
  shuffleArray(pool);
  const selected = count === 'all' ? pool : pool.slice(0, Number(count));

  return selected.map((q) => {
    const indexed = q.choices.map((text, idx) => ({
      text,
      isCorrect: idx === q.answerIndex,
    }));
    shuffleArray(indexed);
    return {
      id: q.id,
      category: q.category,
      subCategory: q.subCategory || null,
      difficulty: q.difficulty || 'medium',
      question: q.question,
      choices: indexed.map((c) => c.text),
      answerIndex: indexed.findIndex((c) => c.isCorrect),
      explanation: q.explanation || '',
    };
  });
}

function shuffleArray(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}

export function getCategoryLabel(categoryId, subCategoryId = null) {
  const found = CATEGORIES.find((c) => c.id === categoryId);
  const base = found ? `${found.icon} ${found.label}` : '💡 クイズ';
  if (subCategoryId) {
    const sub = getSubcategoryMeta(categoryId, subCategoryId);
    if (sub) return `${sub.icon} ${sub.label}`;
  }
  return base;
}

export { getSubcategories, getSubcategoryMeta };

export function getDifficultyMeta(difficultyId) {
  const found = DIFFICULTIES.find((d) => d.id === difficultyId);
  return found || DIFFICULTIES[2];
}
