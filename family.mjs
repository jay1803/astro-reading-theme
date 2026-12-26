// The maxOS family: the one list of sites and the values every site must share.
// Sites built on this theme import it. maxoxo.me, work.maxoxo.me and recipes.maxoxo.me have their own
// front ends and keep a copy; `npm run check:family` compares every live site with this file.

/** Header tabs, in order. `sep` draws the divider between maxoxo.me's own sections and the sibling sites. */
const links = [
  { label: '首页', href: 'https://maxoxo.me/' },
  { label: '产品', href: 'https://maxoxo.me/tag/design/' },
  { label: '读书', href: 'https://maxoxo.me/tag/books/' },
  { label: '片段', href: 'https://maxoxo.me/fragments/' },
  { label: '关于', href: 'https://maxoxo.me/about/' },
  { label: 'MaxAI', href: 'https://work.maxoxo.me/', lang: 'en', sep: true },
  { label: '阅读', href: 'https://read.maxoxo.me/' },
  { label: '菜谱', href: 'https://recipes.maxoxo.me/' },
];

export const family = {
  brand: { label: 'maxOS', href: 'https://maxoxo.me/' },
  links,
  /** Sites that show the shared header. */
  sites: ['https://maxoxo.me/', 'https://work.maxoxo.me/', 'https://read.maxoxo.me/', 'https://recipes.maxoxo.me/'],
  /** Light and dark values of the neutral colors. */
  colors: {
    bg: ['#ffffff', '#0f1011'],
    surface: ['#f7f7f8', '#17181b'],
    ink: ['#282a30', '#ededef'],
    text: ['#3c4149', '#c9cbd0'],
    rule: ['#e9e8ea', '#232428'],
    'rule-strong': ['#d6d5d9', '#393b41'],
    deco: ['#a3a2a9', '#5d6069'],
    mark: ['#e9e9ed', '#2a2c31'],
  },
};

/** Theme option `sharedTheme`: one light/dark choice for every site under maxoxo.me. */
export const familyTheme = { cookie: 'maxos-theme', domain: 'maxoxo.me' };

/**
 * Theme option `network`: the shared header, with this site's tab marked.
 * @param {string} current  Label of this site's tab, e.g. '阅读'
 */
export function familyNetwork(current) {
  if (!links.some((link) => link.label === current)) throw new Error(`[continuum] no family tab named "${current}"`);
  return {
    brand: family.brand,
    links: links.map((link) => (link.label === current ? { ...link, href: '/', current: true } : link)),
  };
}
