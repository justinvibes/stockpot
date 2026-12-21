// Stockpot food catalog: everyday products sold at major Ontario grocery chains
// (No Frills, Loblaws, Metro, Food Basics, FreshCo, Walmart, Real Canadian Superstore,
// Sobeys, Farm Boy, Longo's, T&T, Giant Tiger).
//
// Each line: Name | flyer search query | words that must NOT appear in a matching flyer item
// The query defaults to the name. Matching requires every word of the query (singular or
// plural) to appear in the flyer item's name, and none of the excluded words.

export type CategoryId =
  | 'produce-fruit' | 'produce-veg' | 'meat' | 'seafood' | 'dairy' | 'eggs-plant'
  | 'bakery' | 'grains' | 'canned' | 'condiments' | 'baking' | 'spices'
  | 'frozen' | 'snacks' | 'drinks' | 'international' | 'other'

export interface Category { id: CategoryId; name: string }

export const CATEGORIES: Category[] = [
  { id: 'produce-veg', name: 'Vegetables' },
  { id: 'produce-fruit', name: 'Fruit' },
  { id: 'meat', name: 'Meat & poultry' },
  { id: 'seafood', name: 'Fish & seafood' },
  { id: 'dairy', name: 'Dairy & cheese' },
  { id: 'eggs-plant', name: 'Eggs, tofu & plant protein' },
  { id: 'bakery', name: 'Bread & bakery' },
  { id: 'grains', name: 'Rice, pasta & grains' },
  { id: 'canned', name: 'Canned & jarred' },
  { id: 'condiments', name: 'Sauces, oils & condiments' },
  { id: 'baking', name: 'Baking & sweeteners' },
  { id: 'spices', name: 'Herbs & spices' },
  { id: 'frozen', name: 'Frozen' },
  { id: 'snacks', name: 'Snacks & breakfast' },
  { id: 'drinks', name: 'Drinks' },
  { id: 'international', name: 'World foods' },
  { id: 'other', name: 'Other' },
]

const RAW: Partial<Record<CategoryId, string>> = {
  'produce-veg': `
Onions|onion|soup,ring,powder,green
Red onions|red onion
Green onions|green onion
Garlic||powder,salt,bread,sauce,butter
Ginger||ale,snap,beer,cookie
Potatoes|potato|chip,sweet,salad,frie,fries,hash,wedge
Sweet potatoes|sweet potato|fries,chip
Carrots|carrot|cake,juice
Celery||salt,seed
Broccoli||slaw,frozen
Cauliflower||rice,frozen
Bell peppers|peppers,bell pepper,sweet pepper|black,peppercorn,chili,jalapeno,sauce,pepperoni,flake,dr,cheese,olive,popper,spread,salt,stuffed,roasted,hot,banana,steak,jelly,chip
Spinach||frozen,dip
Baby spinach|spinach
Kale||chip
Romaine lettuce|romaine
Iceberg lettuce|iceberg
Spring mix|spring mix
Cucumbers|cucumber
Tomatoes|tomato|sauce,paste,canned,juice,soup,ketchup,diced,crushed,sundried,salsa
Cherry tomatoes|cherry tomato
Mushrooms|mushroom|soup,canned
Zucchini
Eggplant
Asparagus
Green beans|green bean|canned
Brussels sprouts|brussels sprout
Cabbage||roll,slaw
Bok choy|bok choy
Corn on the cob|corn|flake,chip,starch,syrup,canned,frozen,dog,tortilla,bread,meal,pop
Avocados|avocado|oil
Jalapeños|jalapeno
Squash|squash
Butternut squash|butternut squash
Beets|beet
Cilantro
Parsley||dried,flake
Basil||dried,pesto
Mint||gum,candy,chocolate,tea
Lemons|lemon|juice,cake,tart,pie,iced,tea,pepper,lemonade
Limes|lime|juice,chip,soda
`,
  'produce-fruit': `
Bananas|banana|bread,chip,muffin,leaf,leaves,squishy,toy,steamed,dried,plantain
Apples|apple|juice,sauce,pie,cider,chip,crisp,vinegar
Oranges|orange|juice,chicken,marmalade
Mandarins|mandarin|canned
Clementines|clementine
Grapes|grape|juice,jelly,seed
Strawberries|strawberr|jam,yogurt,frozen,ice
Blueberries|blueberr|muffin,jam,frozen,yogurt
Raspberries|raspberr|jam,frozen
Blackberries|blackberr
Pears|pear|canned,juice
Peaches|peach|canned,iced,tea,yogurt
Pineapple||canned,juice,chunks in
Mangoes|mango|juice,chutney,dried
Watermelon
Cantaloupe
Kiwi
Cherries|cherr|tomato,pie,maraschino
Plums|plum|sauce
`,
  meat: `
Chicken breasts|chicken breast|nugget,strip,deli,soup,burger,canned,frozen breaded
Chicken thighs|chicken thigh
Chicken drumsticks|chicken drumstick
Chicken wings|chicken wing|sauce
Whole chicken|whole chicken
Ground chicken|ground chicken
Ground beef|ground beef
Lean ground beef|lean ground beef
Stewing beef|stewing beef
Steak|steak|sauce,spice,seasoning,salmon,tuna,fries
Striploin steak|striploin
Ribeye steak|rib eye,ribeye
Sirloin steak|sirloin
Beef roast|roast|chicken,coffee,turkey,pork,peanut,almond,vegetable
Pork chops|pork chop
Pork tenderloin|pork tenderloin
Pork shoulder|pork shoulder
Pork belly|pork belly
Ground pork|ground pork
Pork ribs|rib|eye,ribeye,beef rib
Bacon||bit,flavour,flavor,chip
Sausages|sausage|pizza,roll,breakfast sandwich
Italian sausages|italian sausage
Ground turkey|ground turkey
Turkey breast|turkey breast|deli,sliced
Lamb|lamb|lettuce
Deli ham|ham|burger,hamburger,sandwich
Deli turkey|turkey|ground,breast,whole,bacon,sausage
Hot dogs|wiener,hot dog|bun
Pepperoni||pizza
`,
  seafood: `
Salmon fillets|salmon|smoked,canned,oil,sushi
Smoked salmon|smoked salmon
Cod|cod
Tilapia
Haddock
Basa
Shrimp|shrimp|ring,chip,cracker,sauce
Scallops|scallop
Mussels|mussel
Canned tuna|tuna|steak,sushi,frozen
Canned salmon|canned salmon,sockeye salmon
Sardines|sardine
Crab|crab|imitation,apple
`,
  dairy: `
Milk|milk|chocolate,almond,oat,soy,coconut,cashew,bread,condensed,evaporated,powder,bar,crumb,tea,shake,rusk,chikki,coffee,creamer,lactose free,biscuit,cookie,candy,caramel,spread,fruit,nutella
Chocolate milk|chocolate milk
Lactose-free milk|lactose free milk,lactaid
Butter||peanut,almond,chicken,cookie,cup,popcorn,tart,bean,scotch
Margarine
Cream (35%)|whipping cream|ice,cheese,sour,soup
Half-and-half cream (10%)|cream 10,table cream|ice,cheese,sour
Sour cream|sour cream|chip,onion
Plain yogurt|yogurt|greek,frozen,drink,drinkable,tube,bar,raisin,covered,skyr
Greek yogurt|greek yogurt|frozen,bar,drink,drinkable,tube,dip
Cottage cheese|cottage cheese
Cheddar cheese|cheddar|chip,cracker,popcorn,goldfish,soup
Mozzarella|mozzarella|stick,pizza
Parmesan|parmesan,parmigiano|chip,cracker,crisp
Feta|feta
Cream cheese|cream cheese|bagel
Shredded cheese|shredded cheese
Cheese slices|cheese slice,singles
Brie|brie
Halloumi
Ricotta
Ice cream|ice cream|cone,sandwich,bar
`,
  'eggs-plant': `
Eggs|egg|noodle,nog,roll,plant,chocolate,easter,cream,white,shrimp,salted egg,rusk,custard,tart,mayo,sandwich,yolk,ball,bite,bites
Egg whites|egg white
Firm tofu|tofu
Silken tofu|silken tofu,soft tofu
Tempeh
Plant-based ground|plant based ground,beyond meat,impossible
Almond milk|almond milk,almond beverage
Oat milk|oat milk,oat beverage
Soy milk|soy milk,soy beverage
Hummus|hummus
`,
  bakery: `
Sliced bread|bread|crumb,flour,stick,pudding,banana,garlic,naan,pita,corn
Whole wheat bread|whole wheat bread
Sourdough|sourdough
Bagels|bagel|chip,bite,seasoning
English muffins|english muffin
Hamburger buns|hamburger bun,burger bun
Hot dog buns|hot dog bun,sausage bun
Tortillas|tortilla|chip
Pita|pita|chip
Naan|naan
Croissants|croissant
Dinner rolls|dinner roll,kaiser
`,
  grains: `
White rice|rice|krispie,cake,cracker,noodle,vinegar,pudding,paper,cauliflower,brown,wild,mix
Jasmine rice|jasmine rice
Basmati rice|basmati
Brown rice|brown rice
Spaghetti|spaghetti|sauce,squash
Penne|penne
Macaroni|macaroni|salad
Pasta (any short)|pasta|sauce,salad
Lasagna noodles|lasagna|frozen
Egg noodles|egg noodle
Rice noodles|rice noodle,rice vermicelli,rice stick
Ramen / instant noodles|ramen,instant noodle,mr noodle
Udon|udon
Rolled oats|oats|bar,milk,cookie,cheerios,granola,beverage,nog,baby,cereal,drink
Quinoa|quinoa
Couscous|couscous
Orzo|orzo
Breadcrumbs|bread crumb,panko
All-purpose flour|flour|tortilla,corn,almond,coconut
`,
  canned: `
Diced tomatoes|diced tomato
Crushed tomatoes|crushed tomato
Tomato paste|tomato paste
Tomato sauce|tomato sauce
Pasta sauce|pasta sauce,marinara,ragu,classico,prego
Chickpeas|chickpea
Black beans|black bean|sauce
Kidney beans|kidney bean
White beans (cannellini)|white kidney bean,cannellini,white bean
Lentils|lentil|chip,soup
Baked beans|baked bean,beans in tomato
Coconut milk|coconut milk|beverage
Chicken broth|chicken broth,chicken stock
Beef broth|beef broth,beef stock
Vegetable broth|vegetable broth,vegetable stock
Canned soup|soup|mix
Canned corn|corn niblets,kernel corn,canned corn
Salsa|salsa
Peanut butter|peanut butter|cup,cookie,chocolate,bar
Jam|jam,jelly|jelly bean
Honey||nut,mustard,garlic,ham,cereal
Maple syrup|maple syrup|flavour
Pickles|pickle
Olives|olive|oil
`,
  condiments: `
Olive oil|olive oil
Vegetable / canola oil|canola oil,vegetable oil
Sesame oil|sesame oil
Soy sauce|soy sauce
Oyster sauce|oyster sauce
Hoisin sauce|hoisin
Sriracha|sriracha
Hot sauce|hot sauce
Ketchup|ketchup|chip
Mustard|mustard|honey
Mayonnaise|mayonnaise,mayo
Salad dressing|dressing|stuffing
Caesar dressing|caesar dressing
BBQ sauce|bbq sauce,barbecue sauce
Teriyaki sauce|teriyaki
Fish sauce|fish sauce
Rice vinegar|rice vinegar
White vinegar|vinegar|balsamic,rice,cider,chip,wine
Balsamic vinegar|balsamic
Red wine vinegar|red wine vinegar
Apple cider vinegar|cider vinegar
Worcestershire|worcestershire
`,
  baking: `
White sugar|sugar|brown,icing,free,cereal,snap
Brown sugar|brown sugar
Baking powder|baking powder
Baking soda|baking soda
Chocolate chips|chocolate chip|cookie,muffin
Vanilla extract|vanilla extract
Cornstarch|cornstarch,corn starch
Yeast|yeast
`,
  spices: `
Salt|salt|salted,chip,unsalted,garlic,celery,season
Black pepper|black pepper
Chili powder|chili powder
Cumin|cumin
Paprika|paprika|chip
Smoked paprika|smoked paprika
Garam masala|garam masala
Curry powder|curry powder
Dried oregano|oregano
Italian seasoning|italian seasoning
Red pepper flakes|red pepper flake,chili flake
Cinnamon|cinnamon|toast,bun,roll,crunch,cereal
Turmeric
Garlic powder|garlic powder
Bay leaves|bay lea
Sichuan peppercorns|sichuan pepper,szechuan pepper
Chicken bouillon|bouillon,oxo
`,
  frozen: `
Frozen mixed vegetables|mixed vegetable
Frozen peas|peas|snow,snap,chick
Frozen corn|frozen corn
Frozen broccoli|frozen broccoli
Frozen berries|frozen berr,frozen fruit,mixed berr
Frozen shrimp|frozen shrimp
Frozen fish fillets|frozen fish,fish fillet
Frozen pizza|pizza|sauce,dough,pocket
Frozen fries|fries|cheese
Frozen dumplings|dumpling
Frozen chicken nuggets|nugget
Frozen waffles|waffle
`,
  snacks: `
Cereal|cereal|bar
Granola|granola|bar
Granola bars|granola bar
Protein bars|protein bar
Potato chips|chip|chocolate,cookie,tortilla,pita,bagel
Tortilla chips|tortilla chip
Crackers|cracker|rice cracker
Popcorn|popcorn
Almonds|almond|milk,butter,beverage,flour
Mixed nuts|mixed nut,cashew,peanut|butter,cup
Walnuts|walnut
Dark chocolate|dark chocolate
Cookies|cookie|dough,butter
Rice cakes|rice cake|tteok,tteokbokki,topokki,mugwort,hansang,duteop,sliced,stick,bean powder,korean,glutinous,mochi
`,
  drinks: `
Coffee (ground)|coffee|creamer,mate,cake,iced,pod,k-cup
Coffee pods|coffee pod,k-cup,keurig
Tea|tea|iced,ice,kettle,towel,spoon
Orange juice|orange juice
Apple juice|apple juice
Sparkling water|sparkling water,soda water,bubly,perrier,san pellegrino
Bottled water|spring water,bottled water,natural spring
Soft drinks|coca-cola,pepsi,soft drink,soda,pop
Kombucha
Protein shake|protein shake,protein drink,premier protein
`,
  international: `
Kimchi
Miso paste|miso
Gochujang
Mirin|mirin
Chili bean paste (doubanjiang)|doubanjiang,chili bean,bean sauce
Curry paste|curry paste
Rice paper|rice paper
Nori / seaweed|seaweed,nori
Tahini
Chili crisp|chili crisp,chili oil,lao gan ma
Frozen samosas|samosa
Paneer
`,
}

export interface CatalogItem {
  id: string
  name: string
  category: CategoryId
  /** Alternatives: any one of these search phrases may match a flyer item. */
  queries: string[]
  exclude: string[]
}

export const slug = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

function parse(): CatalogItem[] {
  const out: CatalogItem[] = []
  for (const [cat, block] of Object.entries(RAW) as [CategoryId, string][]) {
    for (const line of block.split('\n')) {
      const t = line.trim()
      if (!t) continue
      const [name, q = '', ex = ''] = t.split('|')
      const queries = (q || name.replace(/\(.*?\)/g, '')).split(',').map(s => s.trim().toLowerCase()).filter(Boolean)
      out.push({
        id: slug(name),
        name,
        category: cat,
        queries,
        exclude: ex.split(',').map(s => s.trim().toLowerCase()).filter(Boolean),
      })
    }
  }
  return out
}

export const CATALOG: CatalogItem[] = parse()
export const CATALOG_BY_ID: Record<string, CatalogItem> = Object.fromEntries(CATALOG.map(i => [i.id, i]))
export const categoryName = (id: CategoryId) => CATEGORIES.find(c => c.id === id)?.name ?? id

/** Create an ad-hoc catalog entry for something the user typed that isn't in the catalog. */
export function customItem(name: string): CatalogItem {
  return { id: 'custom-' + slug(name), name, category: 'other', queries: [name.toLowerCase()], exclude: [] }
}
