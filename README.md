# Stockpot

Flyer deals on the foods you actually buy, a pantry, and recipes you can make from it.

- **Deals**: every morning a GitHub Action searches this week's Ontario grocery flyers (No Frills, Food Basics, FreshCo, Loblaws, Metro, Sobeys and more) for the items on your list only, near your postal code.
- **List**: pick from about 285 foods sold at Ontario grocery stores, or add your own.
- **Pantry**: what's in your kitchen, with items you can mark as running low.
- **Cook**: 28 recipes from RecipeTin Eats, Budget Bytes, The Woks of Life, NYT Cooking and others, matched against your pantry, with calories, protein, carbs and fat per serving. Pick ingredients to see what they make together.
- **Stores**: a map of nearby stores, with the ones that have your deals marked.

## Set up (about 10 minutes, once)

1. **Push this folder to a public GitHub repository** named `stockpot`. Public is needed for free GitHub Pages.
2. **Turn on Pages**: repo Settings → Pages → Source: **GitHub Actions**. The *Deploy app* workflow publishes the app to `https://<you>.github.io/stockpot/`.
3. **Allow the scanner to commit**: Settings → Actions → General → Workflow permissions → **Read and write**.
4. **Open the app on your phone** and go through setup (postal code, stores, foods).
5. **Connect sync** in the app's Settings with a fine-grained token:
   GitHub → Settings → Developer settings → Fine-grained tokens → Generate.
   Repository access: only `stockpot`. Permissions: **Contents: read and write**, **Actions: read and write**.
   The token is stored only in that browser and sent only to api.github.com.
6. Saving your list starts a scan right away; deals appear in about two minutes. After that it runs daily at about 6 a.m.
7. **Add to home screen**: in Safari, Share → Add to Home Screen. In Chrome, menu → Install app.

On a second device, open the same link: it picks up your list from the repo. Connect the token there too if you want to edit from it.

## Good to know

- Flyer data comes from the public feed most Canadian flyer apps use (Flipp). It isn't an official API and could change; if a scan fails, the app keeps the last results and says so.
- Your list (postal code, foods, pantry, and approximate location rounded to about 100 m) is stored in `data/user.json`, which is **public** in a public repo. Skip "Use my location" if you'd rather not share it; distances then won't show.
- Calories and macros are estimates from USDA FoodData Central and Health Canada values and ingredient weights. Recipe steps are short summaries; follow the link for the original.
- Maps © OpenStreetMap contributors.

## Develop

```bash
npm install
npm run dev
```

```bash
node --experimental-strip-types scripts/scan.ts
```

Data files live in `data/` and are served to the app in development.
