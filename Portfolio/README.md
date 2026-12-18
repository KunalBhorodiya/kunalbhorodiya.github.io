# Kunal Bhorodiya · Developer Portfolio

A static portfolio for Unreal Engine gameplay and simulation work. Built with Astro, TypeScript, Tailwind CSS and Lucide.

## Local development

Use Node.js 24 and npm 10.8.2 or newer. Install dependencies from the lockfile.

```sh
npm ci
npm run dev
npm run check
npm run build
npm run preview
```

The dev server uses `http://localhost:4321/` by default. Astro writes the static build to `dist/`.

On this workspace, a local Node 24 runtime is also available under `.local-tools/`. If the system Node still points to version 18, start Astro from PowerShell with:

```powershell
& .\.local-tools\node_modules\node\bin\node.exe node_modules/astro/astro.js dev
```

## Add a project

1. Copy an entry in `src/content/projects/` to a new Markdown file. Set a unique `slug` and the next `order` number. Use categories defined in `src/data/portfolio.ts`.
2. Set the title, description, technologies and public metadata. Write the overview below the frontmatter. Leave unknown fields absent. The listing shows pending values for unknown role, classification and status.
3. Place approved images in `public/images/projects/` and videos in `public/videos/`. Add root-relative URLs such as `/images/projects/example.webp`. Media entries require `src`, descriptive `alt`, `width` and `height`.
4. Add optional fields as applicable. The schema in `src/content.config.ts` lists every field. Add smaller image files to `variants` with their `src` and `width` to enable responsive image selection. Set `video.youtubeId` to an 11-character YouTube ID or use `video.src` with `video.captions` pointing to a WebVTT file. Use `screenshots` for a gallery and `diagram` for architecture images.
5. For a code sample, use a fenced Markdown code block in the overview. Use HTML `<details>` and `<summary>` in Markdown for expandable explanations. Set `featured: true` on the project to feature and clear it on the previous entry. If several projects are featured, the first by order is shown.

A new entry automatically appears in the showcase, filters, project pagination and sitemap. No component edits are required.

## Update personal information

1. Edit the `profile` block at the top of `src/data/portfolio.ts` to update your name, title, location, bio, career summary, interests, and contact links. Email links use the `mailto:` format.
2. Add a photo to `public/images/profile/`. For example, save `portrait.webp` there and set `photo: '/images/profile/portrait.webp'` in the `profile` block. The same photo appears on Home and About. A portrait-oriented image works best in the 4:5 frame.
3. Store your résumé PDF under `public/documents/` and set `profile.resume` to its URL path. Empty contact and résumé values render as labeled placeholders.

The same file contains the editable experience and skills lists.

## Deploy

Set `SITE_URL` to the public origin before building to generate absolute canonical and Open Graph URLs and the sitemap. Vercel builds can use the production hostname provided by Vercel automatically.

- **GitHub Pages** — Use Node 24, run `npm ci` and `npm run build`, then upload `dist/` as the GitHub Pages artifact through GitHub Actions. For a repository site, set `SITE_URL=https://OWNER.github.io` and `BASE_PATH=/REPOSITORY/`. Omit `BASE_PATH` for a root site or custom domain served at the root. Select GitHub Actions as the Pages source.
- **Vercel** — Import the repository, select Astro, choose Node 24, and use `npm run build` with `dist` as the output directory. Leave `BASE_PATH` unset for root hosting. Set `SITE_URL` explicitly if using a preferred custom canonical domain.

Project media, résumé and contact links should be reviewed before publication. Only use material approved for public release.
