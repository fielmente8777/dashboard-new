import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Confluence, describeCommit, publishAll, splitTitle, toStorage } from './confluence-sync.mjs';

/** a Confluence kept in memory */
const wiki = (start = []) => {
  const pages = start.map((p, i) => ({ id: String(i + 1), version: { number: 1, message: '' }, ...p }));
  const calls = [];
  const fetcher = async (url, { method, body }) => {
    const u = new URL(url);
    const data = body && JSON.parse(body);
    calls.push(`${method} ${u.pathname.replace('/wiki/api/v2', '')}`);
    const ok = (json) => ({ ok: true, status: 200, text: async () => JSON.stringify(json) });
    if (u.pathname.endsWith('/spaces')) return ok({ results: [{ id: 's1' }] });
    if (method === 'GET' && u.pathname.endsWith('/pages')) return ok({ results: pages.filter((p) => p.title === u.searchParams.get('title')).map(({ id }) => ({ id })) });
    if (method === 'POST') {
      const page = { id: String(pages.length + 1), title: data.title, parentId: data.parentId, body: { storage: data.body }, version: { number: 1, message: '' } };
      pages.push(page);
      return ok(page);
    }
    const page = pages.find((p) => u.pathname.endsWith(`/pages/${p.id}`));
    if (method === 'PUT') Object.assign(page, { body: { storage: data.body }, version: data.version });
    return ok(page);
  };
  return { pages, calls, api: new Confluence({ site: 'https://x.test', email: 'e', token: 't', fetcher, pauseMs: 0 }) };
};
const quiet = () => undefined;
const config = { space: 'PM', home: 'Docs', area: 'Backend', repoUrl: 'https://github.com/o/r' };
const page = (body) => [{ title: 'A (Backend)', body: `${body} eazotel-docs-sync` }];

describe('publishing', () => {
  it('creates the pages under the repository\'s own page, once', async () => {
    const { api, pages } = wiki();
    await publishAll(api, config, page('one'), quiet);
    await publishAll(api, config, page('one'), quiet);
    assert.deepEqual(pages.map((p) => [p.title, p.parentId]), [['Docs', undefined], ['Docs: Backend', '1'], ['A (Backend)', '2']]);
  });

  it('saves a page again only when it changed', async () => {
    const { api, pages, calls } = wiki();
    for (const text of ['one', 'two', 'two']) await publishAll(api, config, page(text), quiet);
    assert.equal(pages[2].version.number, 2);
    calls.length = 0;
    await publishAll(api, config, page('two'), quiet);
    assert.equal(calls.filter((c) => c === 'PUT /pages/3').length, 0);
  });

  it('never touches a page somebody else made', async () => {
    const { api, pages } = wiki([{ title: 'A (Backend)', body: { storage: { value: '<p>mine</p>' } } }]);
    await publishAll(api, config, page('one'), quiet);
    assert.equal(pages[0].body.storage.value, '<p>mine</p>');
  });

  it('stops at once when the token is refused', async () => {
    let calls = 0;
    const api = new Confluence({ site: 'https://x.test', email: 'e', token: 't', pauseMs: 0, fetcher: async () => (calls++, { ok: false, status: 401, text: async () => 'no' }) });
    await assert.rejects(publishAll(api, config, page('one'), quiet), /401/);
    assert.equal(calls, 1);
  });
});

describe('Markdown to Confluence', () => {
  it('escapes raw HTML, keeps code, and points relative links at GitHub', () => {
    const out = toStorage('<script>x</script>\n\n[safety](../S.md) [here](#a) [bad](javascript:alert)\n\n```ts\nif (a < b) {}\n```', { file: 'docs/a.md', repoUrl: 'https://github.com/o/r' });
    assert.ok(!out.includes('<script>'));
    assert.ok(out.includes('<a href="https://github.com/o/r/blob/main/S.md">safety</a> here bad'));
    assert.ok(out.includes('<ac:parameter ac:name="language">ts</ac:parameter><ac:plain-text-body><![CDATA[if (a < b) {}]]>'));
  });

  it('uses the first heading as the title', () => {
    assert.deepEqual(splitTitle('# `Weekly` summary\n\nText', 'x'), { title: 'Weekly summary', body: '\n\nText' });
    assert.equal(splitTitle('Text', 'x').title, 'x');
  });
});

describe('what changed', () => {
  it('reads merge and squash commits', () => {
    assert.deepEqual(describeCommit('Merge pull request #17 from o/b\n\nfeat: Weekly summary\n\nFor every hotel'), { title: 'Weekly summary', pr: 17, body: ['For every hotel'] });
    assert.deepEqual(describeCommit('fix(leads): Phone formats (#8)\n\nCo-authored-by: a <a@b>'), { title: 'Phone formats', pr: 8, body: [] });
  });
});
