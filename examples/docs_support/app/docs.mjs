// The docs the bot answers from: a git clone, searched and read through two tools that cannot leave it.
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { open, realpath } from 'node:fs/promises';
import { join, relative, resolve, sep } from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);
const MAX_CHARS = 30_000;
const cut = (text) => (text.length > MAX_CHARS ? `${text.slice(0, text.lastIndexOf('\n', MAX_CHARS) + 1 || MAX_CHARS)}[truncated]` : text);

// Clone the repository once, then move the clone to the latest commit of `repo` (a changed DOCS_REPO included).
// A failed refresh throws and keeps the last clone. Git never prompts.
export async function syncDocs(repo, dir) {
	const git = (...args) => run('git', args, { env: { ...process.env, GIT_TERMINAL_PROMPT: '0' }, timeout: 120_000 });
	if (!existsSync(join(dir, '.git'))) return void (await git('clone', '--depth', '1', '--', repo, dir));
	await git('-C', dir, 'remote', 'set-url', 'origin', repo);
	await git('-C', dir, 'fetch', '--depth', '1', 'origin');
	await git('-C', dir, 'reset', '--hard', 'FETCH_HEAD');
}

// A Markdown file the model named, resolved inside root, or an error. realpath follows symlinks, so a link can't
// point out; hidden paths (.git, whose config may hold a token) and other file types are refused.
export async function confine(root, path) {
	const base = await realpath(root);
	const full = await realpath(resolve(base, path));
	const file = relative(base, full);
	if (full === base || !full.startsWith(base + sep)) throw new Error(`${path} is outside the docs`);
	if (file.split(sep).some((part) => part.startsWith('.')) || !file.endsWith('.md')) throw new Error(`${path} is not a documentation page`);
	return full;
}

// The published page for a docs file, Hugo style: en/guide/setup.md → <site>/guide/setup/, _index.md → its folder.
// A file outside the prefix (a README) has no page: null.
export function pageUrl(site, prefix, file) {
	let path = file.replaceAll('\\', '/');
	const dir = prefix.replace(/^\/+|\/+$/g, '');
	if (dir) {
		if (!path.startsWith(`${dir}/`)) return null;
		path = path.slice(dir.length + 1);
	}
	path = path.replace(/\.md$/, '').replace(/(^|\/)_?index$/, '');
	return new URL(path ? `${path.split('/').map(encodeURIComponent).join('/')}/` : '', site.endsWith('/') ? site : `${site}/`).href;
}

// Case-insensitive literal search over the Markdown files; the query can't become a ripgrep flag (-e).
export async function search(root, query) {
	try {
		const { stdout } = await run('rg', ['--ignore-case', '--fixed-strings', '--line-number', '--max-count', '3', '--max-columns', '300', '--glob', '*.md', '-e', query, '.'], { cwd: root, maxBuffer: 4 << 20 });
		return cut(stdout) || 'No matches.';
	} catch (error) {
		if (error.code === 1) return 'No matches.'; // ripgrep exits 1 when nothing matched
		throw error;
	}
}

export async function readPage(root, site, prefix, path) {
	const full = await confine(root, path);
	const file = relative(await realpath(root), full);
	const handle = await open(full);
	try {
		const { buffer, bytesRead } = await handle.read(Buffer.alloc(MAX_CHARS * 4), 0, MAX_CHARS * 4, 0); // never the whole of a huge file
		return { file, url: pageUrl(site, prefix, file), text: cut(buffer.subarray(0, bytesRead).toString('utf8')) };
	} finally {
		await handle.close();
	}
}
