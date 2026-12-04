import biIcons from '@iconify-json/bi/icons.json';
import simpleIcons from '@iconify-json/simple-icons/icons.json';
import { getIconData, iconToHTML, iconToSVG, replaceIDs } from '@iconify/utils';

import type { IconifyJSON } from '@iconify/types';

const collections: Record<string, IconifyJSON> = {
  bi: biIcons as IconifyJSON,
  'simple-icons': simpleIcons as IconifyJSON
};

/**
 * `prefix:name` 形式の Iconify アイコンを SVG 文字列にする。ビルド時（Astro のフロントマター）専用。
 * アイコンセット全体をクライアントに送らないため、ブラウザからは呼ばないこと。
 * Render a `prefix:name` Iconify icon to an SVG string. Build time only (Astro frontmatter):
 * don't call it from the browser, or the whole icon set gets shipped.
 */
export function iconSvg(icon: string, attrs: Record<string, string> = {}): string {
  const [prefix = '', name = ''] = icon.split(':');
  const collection = collections[prefix];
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
 * アイコンがローカルのアイコンセットにあるか。astro-icon は無いアイコンでビルドを落とすので、事前に確かめる。
 * Whether the icon exists in the local icon sets. astro-icon fails the build on a missing icon, so check first.
 */
export function hasIcon(icon: string): boolean {
  const [prefix = '', name = ''] = icon.split(':');
  const collection = collections[prefix];
  return !!collection && !!getIconData(collection, name);
}
