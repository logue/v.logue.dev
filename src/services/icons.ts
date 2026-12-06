import carbon from '@iconify-json/carbon/icons.json';
import simpleIcons from '@iconify-json/simple-icons/icons.json';
import { getIconData, iconToHTML, iconToSVG, replaceIDs } from '@iconify/utils';

import { customIcons } from '@/data/customIcons.ts';

import type { IconifyIcon, IconifyJSON } from '@iconify/types';

const collections: Record<string, IconifyJSON> = {
  carbon: carbon as IconifyJSON,
  'simple-icons': simpleIcons as IconifyJSON,
  custom: customIcons
};

/**
 * `prefix:name` 形式の Iconify アイコンを SVG 文字列にする。ビルド時（Astro のフロントマター）専用。
 * アイコンセット全体をクライアントに送らないため、ブラウザからは呼ばないこと。
 * Render a `prefix:name` Iconify icon to an SVG string. Build time only (Astro frontmatter):
 * don't call it from the browser, or the whole icon set gets shipped.
 */
export function iconSvg(icon: string, attrs: Record<string, string> = {}): string {
  const [prefix = '', name = ''] = icon.split(':');
  const collection = Object.prototype.hasOwnProperty.call(collections, prefix)
    ? collections[prefix]
    : undefined;
  const data = collection ? getIconData(collection, name) : null;
  if (!data) throw new Error(`[icons] Unknown icon: ${icon}`);
  const { attributes, body } = iconToSVG(data, { height: '1em' });
  return iconToHTML(replaceIDs(body), {
    ...attributes,
    'aria-hidden': 'true',
    fill: 'currentColor',
    ...attrs
  });
}

/**
 * アイコンがローカルのアイコンセットにあるか。iconSvg は無いアイコンで例外を投げるので、事前に確かめる。
 * Whether the icon exists in the local icon sets. iconSvg throws on a missing icon, so check first.
 */
export function hasIcon(icon: string): boolean {
  const [prefix = '', name = ''] = icon.split(':');
  const collection = Object.prototype.hasOwnProperty.call(collections, prefix)
    ? collections[prefix]
    : undefined;
  return !!collection && !!getIconData(collection, name);
}

/**
 * `prefix:name` 形式のアイコンデータを返す。ビルド時に取り出して @iconify/vue の `<Icon :icon>` に渡す用。
 * 名前だけ渡すと @iconify/vue が実行時に API へ取りに行くので、データごと渡す。
 * Return the data of a `prefix:name` icon, extracted at build time for @iconify/vue's `<Icon :icon>`.
 * Passing only the name makes @iconify/vue fetch from the API at runtime, so pass the data itself.
 */
export function iconData(icon: string): IconifyIcon {
  const [prefix = '', name = ''] = icon.split(':');
  const collection = Object.prototype.hasOwnProperty.call(collections, prefix)
    ? collections[prefix]
    : undefined;
  const data = collection ? getIconData(collection, name) : null;
  if (!data) throw new Error(`[icons] Unknown icon: ${icon}`);
  return data;
}
