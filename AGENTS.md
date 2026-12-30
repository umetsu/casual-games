# Casual Games development rules

- This repository is a monorepo. Each game lives under `games/<game-id>/`.
- `develop` is the development branch. Direct pushes and ordinary merges are allowed.
- `main` is production. Only promote commits that have passed local rule tests and browser verification. Direct pushes are allowed after verification; prefer a regular merge from develop.
- Never rebase, squash, amend published commits, force-push, or otherwise rewrite Git history.
- Verify the actual game entry point in a browser, including mobile layout, before promoting to main.
- GitHub Pages publishes production at the project root and the development preview under `/preview/`. Never copy unverified develop changes into the production root.
- Use relative URLs so games work in both locations and local hosting. Do not commit credentials or user data.

- When changing game JS or CSS, bump its version query in HTML and for changed imported modules so GitHub Pages browser caching cannot mix old and new releases. Version audio filenames when changing their contents.
- Use Oxlint and Oxfmt. Run `npm run check` and `npm run test:browser` before release.
- Colocate tests beside the source under each game (e.g. `rules.test.js`, `game.browser.test.mjs`). Keep benchmark scripts next to the code being measured. Do not publish test or benchmark files in Pages artifacts.
