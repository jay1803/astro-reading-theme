// Compares every live family site with family.mjs: header tabs, colors, the shared light/dark cookie and
// the tags a shared link needs. Run after changing family.mjs or releasing any site: npm run check:family
import { family, familyTheme } from '../family.mjs';

const get = async (url) => {
  const response = await fetch(url, { headers: { accept: 'text/html,*/*' }, signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`${url} returned ${response.status}`);
  return response.text();
};
const attr = (tag, name) => tag.match(new RegExp(`\\s${name}=(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`))?.slice(1).find((v) => v !== undefined);
const page = (href, base) => new URL(href, base).href.replace(/index\.html$/, '');
const hex = (value) => {
  const v = value.toLowerCase();
  return /^#[0-9a-f]{3}$/.test(v) ? '#' + [...v.slice(1)].map((c) => c + c).join('') : v;
};

async function check(site) {
  const problems = [];
  const html = await get(site);

  const header = html.match(/<header[\s\S]*?<\/header>/)?.[0] ?? '';
  const tabs = [...header.matchAll(/(<a\s[^>]*>)([\s\S]*?)<\/a>/g)]
    .map(([, tag, body]) => `${body.replace(/<[^>]*>/g, '').trim()} ${page(attr(tag, 'href') ?? '', site)}`);
  const wanted = [family.brand, ...family.links].map((link) => `${link.label} ${link.href}`);
  const found = tabs.filter((tab) => wanted.includes(tab));
  for (const tab of wanted) if (!found.includes(tab)) problems.push(`header is missing: ${tab}`);
  if (!problems.length && found.join('\n') !== wanted.join('\n')) problems.push(`header order: ${found.join(', ')}`);

  const assets = (pattern, name) => Promise.all([...html.matchAll(pattern)]
    .map(([tag]) => attr(tag, name)).filter(Boolean).map((url) => new URL(url, site))
    .filter((url) => url.origin === new URL(site).origin).map((url) => get(url)));
  const styles = await assets(/<link\s[^>]*rel=["']?stylesheet[^>]*>/g, 'href');
  const css = [html, ...styles].join('\n');
  for (const [name, values] of Object.entries(family.colors)) {
    const declared = new Set([...css.matchAll(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{3,8})`, 'g'))].map((m) => hex(m[1])));
    for (const value of values) if (!declared.has(value)) problems.push(`color --${name} ${value} not found (has ${[...declared].join(', ') || 'none'})`);
  }

  const scripts = await assets(/<script\s[^>]*src=[^>]*>/g, 'src');
  if (![html, ...scripts].some((text) => text.includes(familyTheme.cookie))) problems.push(`does not use the ${familyTheme.cookie} cookie`);

  const metas = [...html.matchAll(/<(?:meta|link)\s[^>]*>/g)].map(([tag]) => tag);
  const has = (name, value) => metas.some((tag) => attr(tag, name) === value && (attr(tag, 'content') || attr(tag, 'href')));
  if (!has('name', 'description')) problems.push('no description');
  if (!has('rel', 'canonical')) problems.push('no canonical URL');
  for (const key of ['og:title', 'og:url', 'og:image']) if (!has('property', key)) problems.push(`no ${key}`);
  return problems;
}

let failed = 0;
for (const site of family.sites) {
  const problems = await check(site).catch((error) => [error.message]);
  console.log(`${problems.length ? '✗' : '✓'} ${site}`);
  for (const problem of problems) console.log(`    ${problem}`);
  failed += problems.length;
}
process.exitCode = failed ? 1 : 0;
