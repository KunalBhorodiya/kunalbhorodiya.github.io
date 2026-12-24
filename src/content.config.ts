import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';
import { categories } from './data/portfolio';

const cms = process.env.PORTFOLIO_CMS ?? (existsSync('.env') && parseEnv(readFileSync('.env', 'utf8')).PORTFOLIO_CMS);

const media = z.object({
  src: z.string().min(1),
  alt: z.string().min(1),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  variants: z.array(z.object({
    src: z.string().min(1),
    width: z.number().int().positive(),
  })).optional(),
});

export const collections = {
  projects: defineCollection({
    loader: glob({ pattern: '**/*.md', base: cms === 'true' ? './.portfolio-content' : './src/content/projects' }),
    schema: z.object({
      title: z.string().min(1),
      body: z.string().optional(),
      platform: z.string().optional(),
      engine: z.string().optional(),
      demoUrl: z.string().url().regex(/^https:\/\//).optional(),
      slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
      order: z.number().int().positive(),
      description: z.string(),
      categories: z.array(z.enum(categories)).min(1),
      technologies: z.array(z.string()),
      role: z.string().optional(),
      company: z.string().optional(),
      duration: z.string().optional(),
      classification: z.enum(['Professional', 'Personal']).optional(),
      status: z.string().optional(),
      featured: z.boolean().default(false),
      thumbnail: media.optional(),
      video: z.object({
        src: z.string().min(1).optional(),
        youtubeId: z.string().regex(/^[\w-]{11}$/).optional(),
        captions: z.string().optional(),
      }).refine(({ src, youtubeId }) => Boolean(src) !== Boolean(youtubeId), 'Provide exactly one video source').optional(),
      screenshots: z.array(media).default([]),
      responsibilities: z.array(z.string()).default([]),
      features: z.array(z.string()).default([]),
      technicalImplementation: z.string().optional(),
      architecture: z.string().optional(),
      diagram: media.optional(),
      challenges: z.string().optional(),
      optimization: z.string().optional(),
      githubUrl: z.string().url().regex(/^https:\/\//).optional(),
      downloadUrl: z.string().optional(),
    }),
  }),
};
