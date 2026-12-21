import { file } from 'astro/loaders';
import { z } from 'astro/zod';

import { defineCollection } from 'astro:content';
import { parse } from 'yaml';

/**
 * src/schemas/link-collection.json と同じ形。YAML の編集時は JSON Schema、ビルド時はこの Zod で検証する。
 * Same shape as src/schemas/link-collection.json: JSON Schema while editing YAML, Zod at build time.
 */
const linkSchema = z.object({
  name: z.string(),
  url: z.string().optional(),
  icon: z.string().optional()
});

/**
 * src/schemas/achivement.json と同じ形 / Same shape as src/schemas/achivement.json
 */
const achievementSchema = z.object({
  category: z.string(),
  name: z.string(),
  description: z.string().optional(),
  url: z.string().optional()
});

/**
 * src/schemas/words-collection.json と同じ形 / Same shape as src/schemas/words-collection.json
 */
const wordsSchema = z.strictObject({
  interval: z
    .strictObject({ min: z.number().nonnegative(), max: z.number().nonnegative() })
    .refine(({ min, max }) => min <= max, 'interval.min must not exceed interval.max'),
  duration: z.number().positive(),
  count: z
    .strictObject({ min: z.int().positive(), max: z.int().positive() })
    .refine(({ min, max }) => min <= max, 'count.min must not exceed count.max'),
  words: z.array(z.string()).min(1)
});

export type SubliminalWords = z.infer<typeof wordsSchema>;

/**
 * file() ローダーは各要素に一意な id を要求する。YAML 上の位置を 0 埋めして id にし、id 順 = YAML の順にする。
 * The file() loader needs a unique id per entry. The zero-padded YAML position is used, so id order = YAML order.
 */
const yamlList = (path: string) =>
  file(path, {
    parser: text =>
      (parse(text) as Record<string, unknown>[]).map((item, i) => ({
        id: String(i).padStart(4, '0'),
        ...item
      }))
  });

/** id 順（= YAML の順）に並べる / Sort by id, i.e. YAML order */
export const byId = <T extends { id: string }>(entries: T[]) =>
  entries.toSorted((a, b) => a.id.localeCompare(b.id));

export const collections = {
  achievements: defineCollection({
    loader: yamlList('src/data/achievements.yaml'),
    schema: achievementSchema
  }),
  navigation: defineCollection({
    loader: yamlList('src/data/navigation.yaml'),
    schema: linkSchema
  }),
  socialLinks: defineCollection({
    loader: yamlList('src/data/social-links.yaml'),
    schema: linkSchema
  }),
  // 表示には使わず、ビルド時の検証だけを担う。値は glitchBackground.ts が直接読み込む。
  // Only validates at build time; glitchBackground.ts imports the values directly.
  subliminalWords: defineCollection({
    loader: file('src/data/subliminal-words.yaml', {
      parser: text => ({ settings: parse(text) as Record<string, unknown> })
    }),
    schema: wordsSchema
  })
};
