# Jaime Ayala Morales — Executive Profile

Plain HTML, CSS and JavaScript. No framework at runtime, no backend, no API keys.

## Files
- `index.html` — page markup and content
- `styles.css` — design system (light/dark)
- `script.js` — theme toggle, reveals, Ambassador UI (ES module)
- `ambassador.js` — exports `answerQuestion(question, facts)` returning `{ answer, source }`
- `facts.json` — verified facts `{ facts: [{ id, source, keywords, answer }], policies: { unknown, compensation } }`
- `public/favicon.svg` — optional icon (copy to root as `favicon.svg`)

## Local preview
`pnpm --filter @workspace/executive-resume dev` (Vite is used only as a static server).

## Export to GitHub Pages
1. Create a repository and copy `index.html`, `styles.css`, `script.js`, `ambassador.js`, `facts.json` (and `public/favicon.svg` as `favicon.svg`) into its root.
2. Settings → Pages → Deploy from branch → `main` / root.

All paths are relative, so the site also works from a project subpath. The Ambassador fetches `facts.json`, so it needs HTTP(S); opening `index.html` from disk shows an explicit unavailable message.
