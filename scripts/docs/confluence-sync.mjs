// Publishes this repository's documentation to Confluence.
//
// Runs in GitHub after every merge (.github/workflows/confluence-docs.yml). Which files become
// pages is in docs/confluence.json. Two kinds of page:
//   - one page per Markdown file, titled with the file's first heading;
//   - "What changed", rebuilt from the merged commits every time.
//
//   node scripts/docs/confluence-sync.mjs            publish (needs CONFLUENCE_EMAIL and CONFLUENCE_API_TOKEN)
//   node scripts/docs/confluence-sync.mjs --dry-run  write the pages to .confluence-preview/ instead
//
// It only touches pages it made itself: each one carries MARKER, and a page with the same title
// but without it is left alone. A page whose content did not change is not saved again.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Marked } from 'marked';

const MARKER = 'eazotel-docs-sync';
const PAUSE_MS = 250; // between requests: Confluence limits bursts
const TIMEOUT_MS = 30_000;
const MAX_CHANGES = 150;

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const cdata = (s) => `<![CDATA[${String(s).replace(/]]>/g, ']]]]><![CDATA[>')}]]>`;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// ---------------------------------------------------------------- Markdown -> Confluence

/** Confluence's page format is XHTML: every tag closed, code in a macro, no raw HTML from the file. */
export const toStorage = (markdown, { file = '', repoUrl = '', branch = 'main' } = {}) => {
  const link = (href) => {
    if (/^(https?:|mailto:)/i.test(href)) return href;
    if (href.startsWith('#')) return null; // a heading on the same page
    if (/^[a-z][a-z0-9+.-]*:/i.test(href)) return null; // javascript: and friends
    const target = path.posix.normalize(path.posix.join(path.posix.dirname(file), href));
    return repoUrl ? `${repoUrl}/blob/${branch}/${target}` : null;
  };
  const marked = new Marked({ gfm: true });
  marked.use({
    renderer: {
      code({ text, lang }) {
        const language = /^[a-z0-9+#-]+/i.exec(lang ?? '')?.[0];
        const name = language ? `<ac:parameter ac:name="language">${esc(language)}</ac:parameter>` : '';
        return `<ac:structured-macro ac:name="code">${name}<ac:plain-text-body>${cdata(text)}</ac:plain-text-body></ac:structured-macro>`;
      },
      html: ({ text }) => esc(text),
      br: () => '<br />',
      hr: () => '<hr />',
      image: ({ text, href }) => esc(text || href),
      checkbox: ({ checked }) => (checked ? '☑ ' : '☐ '),
      link({ href, tokens }) {
        const text = this.parser.parseInline(tokens);
        const url = link(href);
        return url ? `<a href="${esc(url)}">${text}</a>` : text;
      }
    }
  });
  return marked.parse(markdown).trim();
};

/** the first "# Heading" is the page's title and is not repeated in the page */
export const splitTitle = (markdown, fallback) => {
  const match = /^#[ \t]+(.+?)[ \t]*#*[ \t]*$/m.exec(markdown);
  if (!match) return { title: fallback, body: markdown };
  const title = match[1].replace(/[`*_/]+/g, '').trim();
  return { title, body: markdown.slice(0, match.index) + markdown.slice(match.index + match[0].length) };
};

const note = (text) =>
  `<ac:structured-macro ac:name="info"><ac:parameter ac:name="title">Updated automatically</ac:parameter><ac:rich-text-body><p>${text}</p><p><sub>${MARKER}</sub></p></ac:rich-text-body></ac:structured-macro>`;

// ---------------------------------------------------------------- which files

/** "src/services/*\/README.md": * stands for one folder or file name */
export const expand = (pattern, root) => {
  let found = [''];
  for (const part of pattern.split('/')) {
    const next = [];
    for (const base of found) {
      const dir = path.join(root, base);
      if (!part.includes('*')) {
        if (existsSync(path.join(dir, part))) next.push(path.posix.join(base, part));
        continue;
      }
      if (!existsSync(dir) || !statSync(dir).isDirectory()) continue;
      const rule = new RegExp(`^${part.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`);
      for (const name of readdirSync(dir).sort()) if (rule.test(name)) next.push(path.posix.join(base, name));
    }
    found = next;
  }
  return found.filter((f) => f && statSync(path.join(root, f)).isFile());
};

/** the merged work, newest first: [{ hash, date, title, body }] */
const mergedChanges = (root) => {
  const out = execFileSync('git', ['log', '--first-parent', `-n${MAX_CHANGES}`, '--date=format:%Y-%m-%d', '--format=%H%x1f%ad%x1f%B%x1e'], { cwd: root, encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 });
  return out.split('\x1e').map((s) => s.trim()).filter(Boolean).map((entry) => {
    const [hash, date, message = ''] = entry.split('\x1f');
    return { hash, date, ...describeCommit(message) };
  });
};

/** "Merge pull request #17 from x/y\n\nTitle" -> { title: "Title", pr: 17 }; squash "Title (#17)" too */
export const describeCommit = (message) => {
  const lines = message.trim().split('\n').map((l) => l.trim());
  const merge = /^Merge pull request #(\d+)/.exec(lines[0] ?? '');
  const rest = lines.slice(1).filter(Boolean);
  const first = merge ? (rest.shift() ?? lines[0]) : (lines[0] ?? '');
  const squash = /\s*\(#(\d+)\)$/.exec(first);
  return {
    title: (squash ? first.slice(0, squash.index) : first).replace(/^(feat|fix|chore|docs|refactor|perf|test|build|ci)(\([^)]*\))?!?:\s*/i, ''),
    pr: merge ? Number(merge[1]) : squash ? Number(squash[1]) : null,
    body: rest.filter((l) => !/^(co-authored-by|signed-off-by):/i.test(l)).slice(0, 6)
  };
};

const changesPage = (changes, repoUrl) => {
  const months = new Map();
  for (const c of changes) months.set(c.date.slice(0, 7), [...(months.get(c.date.slice(0, 7)) ?? []), c]);
  const name = (key) => new Date(`${key}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const url = (c) => (c.pr ? `${repoUrl}/pull/${c.pr}` : `${repoUrl}/commit/${c.hash}`);
  return [...months]
    .map(([key, list]) => {
      const rows = list.map((c) => {
        const detail = c.body.length ? `<p>${c.body.map((l) => esc(l.replace(/^[-*]\s+/, '• '))).join('<br />')}</p>` : '';
        return `<tr><td><p>${esc(c.date)}</p></td><td><p><a href="${esc(url(c))}">${esc(c.title)}</a></p>${detail}</td></tr>`;
      });
      return `<h2>${name(key)}</h2><table><tbody><tr><th><p>Date</p></th><th><p>What changed</p></th></tr>${rows.join('')}</tbody></table>`;
    })
    .join('');
};

/** every page of this repository: [{ title, body }], the area's own page first */
export const buildPages = (root, config) => {
  const { area, repoUrl, branch } = config;
  const pages = [];
  const used = new Set();
  const add = (title, body) => {
    let unique = `${title} (${area})`;
    for (let i = 2; used.has(unique.toLowerCase()); i++) unique = `${title} ${i} (${area})`;
    used.add(unique.toLowerCase());
    pages.push({ title: unique, body });
  };
  for (const file of new Set(config.include.flatMap((p) => expand(p, root)))) {
    const markdown = readFileSync(path.join(root, file), 'utf8');
    const { title, body } = splitTitle(markdown, path.basename(file, '.md'));
    const source = `<a href="${esc(`${repoUrl}/blob/${branch}/${file}`)}">${esc(file)}</a>`;
    add(title, note(`Written from ${source} each time code is merged. Change it there, not here.`) + toStorage(body, { file, repoUrl, branch }));
  }
  if (config.changes !== false) {
    add('What changed', note('Rebuilt from the merged work each time code is merged.') + changesPage(mergedChanges(root), repoUrl));
  }
  return pages;
};

// ---------------------------------------------------------------- Confluence

export class Confluence {
  constructor({ site, email, token, fetcher = fetch, pauseMs = PAUSE_MS }) {
    Object.assign(this, { base: `${site.replace(/\/$/, '')}/wiki/api/v2`, fetcher, pauseMs });
    this.headers = { Authorization: `Basic ${Buffer.from(`${email}:${token}`).toString('base64')}`, Accept: 'application/json', 'Content-Type': 'application/json' };
  }

  async call(method, url, body) {
    await sleep(this.pauseMs);
    const response = await this.fetcher(`${this.base}${url}`, { method, headers: this.headers, body: body && JSON.stringify(body), signal: AbortSignal.timeout(TIMEOUT_MS) });
    const text = await response.text();
    if (!response.ok) throw Object.assign(new Error(`Confluence ${method} ${url.split('?')[0]} answered ${response.status}: ${text.slice(0, 300)}`), { status: response.status });
    return text ? JSON.parse(text) : null;
  }

  async spaceId(key) {
    const { results } = await this.call('GET', `/spaces?keys=${encodeURIComponent(key)}`);
    if (!results?.length) throw new Error(`The Confluence space "${key}" was not found, or this account can't open it.`);
    return results[0].id;
  }

  /** creates or updates one page; says what it did */
  async publish({ spaceId, parentId, title, body }) {
    const hash = createHash('sha256').update(`${title}\n${body}`).digest('hex').slice(0, 16);
    const message = `docs sync ${hash}`;
    const { results } = await this.call('GET', `/pages?space-id=${spaceId}&status=current&title=${encodeURIComponent(title)}`);
    if (!results?.length) {
      const page = await this.call('POST', '/pages', { spaceId, status: 'current', title, ...(parentId && { parentId }), body: { representation: 'storage', value: body } });
      return { id: page.id, done: 'created' };
    }
    const page = await this.call('GET', `/pages/${results[0].id}?body-format=storage`);
    if (!page.body?.storage?.value?.includes(MARKER)) return { id: page.id, done: 'left alone: somebody else made a page with this title' };
    if (page.version?.message === message) return { id: page.id, done: 'unchanged' };
    await this.call('PUT', `/pages/${page.id}`, { id: page.id, status: 'current', title, body: { representation: 'storage', value: body }, version: { number: page.version.number + 1, message } });
    return { id: page.id, done: 'updated' };
  }
}

/** home page → this repository's page → its documents. One page's failure never stops the others. */
export const publishAll = async (api, config, pages, log = console.log) => {
  const spaceId = await api.spaceId(config.space);
  const home = await api.publish({
    spaceId,
    title: config.home,
    body: `${note('Written from GitHub each time code is merged.')}<p>How the Eazotel product works and what changed, kept up to date by the code itself.</p><ac:structured-macro ac:name="children"><ac:parameter ac:name="depth">2</ac:parameter></ac:structured-macro>`
  });
  const area = await api.publish({
    spaceId,
    parentId: home.id,
    title: `${config.home}: ${config.area}`,
    body: `${note(`Written from <a href="${esc(config.repoUrl)}">${esc(config.repoUrl.split('/').pop())}</a> each time code is merged.`)}<ac:structured-macro ac:name="children" />`
  });
  let failed = 0;
  for (const page of pages) {
    try {
      const { done } = await api.publish({ spaceId, parentId: area.id, ...page });
      log(`${page.title}: ${done}`);
    } catch (error) {
      if ([401, 403].includes(error.status)) throw error; // the token: every page would fail the same way
      failed++;
      log(`${page.title}: FAILED ${error.message}`);
    }
  }
  return { failed };
};

// ---------------------------------------------------------------- run

const main = async () => {
  const root = process.cwd();
  const config = JSON.parse(readFileSync(path.join(root, 'docs/confluence.json'), 'utf8'));
  const pages = buildPages(root, config);
  if (process.argv.includes('--dry-run')) {
    const out = path.join(root, '.confluence-preview');
    mkdirSync(out, { recursive: true });
    for (const [i, p] of pages.entries()) writeFileSync(path.join(out, `${String(i).padStart(2, '0')}.xml`), p.body);
    console.log(pages.map((p) => `${p.title}  (${p.body.length} characters)`).join('\n'));
    return;
  }
  const { CONFLUENCE_EMAIL: email, CONFLUENCE_API_TOKEN: token } = process.env;
  if (!email || !token) {
    console.log('::warning::Documentation was not published: add CONFLUENCE_EMAIL and CONFLUENCE_API_TOKEN to this repository\'s Actions secrets.');
    return;
  }
  const { failed } = await publishAll(new Confluence({ site: config.site, email, token }), config, pages);
  if (failed) process.exitCode = 1;
};

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(`::error::${error.message}`);
    process.exitCode = 1;
  });
}
