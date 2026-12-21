import { NUTRITION } from '../data/nutrition.ts'
import type { Recipe } from '../data/recipes.ts'

export interface Macros { kcal: number; protein: number; carbs: number; fat: number }

export function macrosPerServing(r: Recipe): Macros {
  let kcal = 0, protein = 0, fat = 0, carbs = 0
  for (const i of r.ingredients) {
    if (i.optional) continue
    const n = NUTRITION[i.id]
    if (!n) continue
    kcal += n[0] * i.g / 100; protein += n[1] * i.g / 100; fat += n[2] * i.g / 100; carbs += n[3] * i.g / 100
  }
  const s = r.serves
  return { kcal: Math.round(kcal / s), protein: Math.round(protein / s), carbs: Math.round(carbs / s), fat: Math.round(fat / s) }
}

export type IngredientState = 'have' | 'staple' | 'missing' | 'optional'

export interface RecipeFit {
  recipe: Recipe
  macros: Macros
  states: IngredientState[]
  missing: string[] // catalog ids, required only
  haveCount: number
  needCount: number
}

export function fitRecipe(r: Recipe, pantry: Set<string>, staples: Set<string>): RecipeFit {
  const states: IngredientState[] = r.ingredients.map(i =>
    pantry.has(i.id) ? 'have' : staples.has(i.id) ? 'staple' : i.optional ? 'optional' : 'missing')
  const required = r.ingredients.filter(i => !i.optional)
  const missing = r.ingredients.filter((_, k) => states[k] === 'missing').map(i => i.id)
  return { recipe: r, macros: macrosPerServing(r), states, missing, haveCount: required.length - missing.length, needCount: required.length }
}
