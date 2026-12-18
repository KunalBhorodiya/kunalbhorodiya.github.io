# Portfolio contributor instructions

- Build static pages with Astro, use strict TypeScript and keep Tailwind utilities and shared design rules easy to trace.
- Place reusable presentation in `src/components/`, the HTML shell and metadata in `src/layouts/`, routes in `src/pages/`, and shared styles in `src/styles/`.
- Add projects as Markdown in `src/content/projects/`. Keep the field schema in `src/content.config.ts` and profile, categories, employment and skills in `src/data/portfolio.ts`.
- Use `asset()` for site-relative media and links so repository-based GitHub Pages deployments work. Keep assets in `public/`. Supply descriptive image alt text and intrinsic dimensions, and captions for video.
- Preserve the near-black palette, off-white text, amber accent, compact Ubuntu typography and numbered editorial project lists. Use visible keyboard focus and honor reduced-motion preferences.
- Use approved public content and labeled placeholders. Leave unverified dates, titles, roles, achievements, project status and personal URLs pending. Keep confidential work out of the repository.
- Verify changes with `npm run check` and `npm run build` on Node 24. Check keyboard navigation and responsive layout when changing the UI.
