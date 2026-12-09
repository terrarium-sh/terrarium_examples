import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { confine, pageUrl, readPage, search, syncDocs } from './docs.mjs';

const root = mkdtempSync(join(tmpdir(), 'docs-'));
const outside = mkdtempSync(join(tmpdir(), 'outside-'));
writeFileSync(join(outside, 'secret.md'), 'outside');
mkdirSync(join(root, 'en/guide'), { recursive: true });
mkdirSync(join(root, '.git'));
writeFileSync(join(root, 'en/guide/setup.md'), '# Setup\nRun the installer.\n');
writeFileSync(join(root, '.git/config.md'), 'url = https://user:TOKEN@example.com/docs');
writeFileSync(join(root, 'notes.txt'), 'not a page');
writeFileSync(join(root, 'README.md'), 'repository readme');
symlinkSync(join(outside, 'secret.md'), join(root, 'en/link.md'));

test('page URLs follow the Hugo layout', () => {
	assert.equal(pageUrl('https://docs.example.com', 'en', 'en/guide/setup.md'), 'https://docs.example.com/guide/setup/');
	assert.equal(pageUrl('https://docs.example.com/', 'en/', 'en/guide/_index.md'), 'https://docs.example.com/guide/');
	assert.equal(pageUrl('https://docs.example.com', '', 'index.md'), 'https://docs.example.com/');
	assert.equal(pageUrl('https://d.example', 'en', 'en/a#b?.md'), 'https://d.example/a%23b%3F/');
	assert.equal(pageUrl('https://d.example', 'en', 'README.md'), null, 'a file outside the site has no page');
});

test('reads are Markdown pages inside the docs, nothing else', async () => {
	const page = await readPage(root, 'https://d.example', 'en', 'en/guide/setup.md');
	assert.equal(page.url, 'https://d.example/guide/setup/');
	assert.match(page.text, /installer/);
	await assert.rejects(confine(join(root, 'en'), '../outside/secret.md'), /outside the docs|ENOENT/);
	await assert.rejects(confine(root, join(outside, 'secret.md')), /outside the docs/);
	await assert.rejects(confine(root, 'en/link.md'), /outside the docs/, 'a symlink out is refused');
	await assert.rejects(confine(root, '.git/config.md'), /not a documentation page/, '.git is hidden');
	await assert.rejects(confine(root, 'notes.txt'), /not a documentation page/);
});

test('search treats the query as text, never as a ripgrep flag', async () => {
	assert.match(await search(root, 'INSTALLER'), /setup\.md:2:Run the installer/);
	assert.equal(await search(root, '--files'), 'No matches.');
	assert.equal(await search(root, 'TOKEN'), 'No matches.', 'hidden folders are not searched');
});

test('sync clones, follows a changed repository, and keeps the clone when a refresh fails', async () => {
	const git = (...args) => execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...args]);
	const repo = (name, text) => {
		const dir = join(root, name);
		git('init', '-q', dir);
		writeFileSync(join(dir, 'a.md'), text);
		git('-C', dir, 'add', '.');
		git('-C', dir, 'commit', '-qm', text);
		return `file://${dir}`;
	};
	const one = repo('one', 'v1'), two = repo('two', 'v2');
	const clone = join(root, 'clone');
	await syncDocs(one, clone);
	assert.equal(readFileSync(join(clone, 'a.md'), 'utf8'), 'v1');
	await syncDocs(two, clone);
	assert.equal(readFileSync(join(clone, 'a.md'), 'utf8'), 'v2', 'a changed DOCS_REPO is followed');
	await assert.rejects(syncDocs('file:///nonexistent', clone));
	assert.ok(existsSync(join(clone, 'a.md')), 'the clone is still there');
});
