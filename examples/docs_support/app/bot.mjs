// A Discord support bot: answers questions in the watched channels from one documentation repository.
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Client, Events, GatewayIntentBits } from 'discord.js';
import { Type } from 'typebox';
import { createAgentSession, createExtensionRuntime, defineTool, ModelRuntime, SessionManager, SettingsManager } from '@earendil-works/pi-coding-agent';
import { readPage, search, syncDocs } from './docs.mjs';

const ASK = process.argv[2] === '--ask'; // try it without Discord: node bot.mjs --ask "How do I install it?"
const need = (name) => process.env[name] || (console.error(`${name} is not set (see .env.example)`), process.exit(1));
const list = (name) => (process.env[name] ?? '').split(',').map((s) => s.trim()).filter(Boolean);
// Every setting up front, so a missing one fails at once. The tokens leave the environment: git and rg never see them.
const DISCORD_TOKEN = ASK ? '' : need('DISCORD_TOKEN');
const OPENCODE_API_KEY = need('OPENCODE_API_KEY');
delete process.env.DISCORD_TOKEN;
delete process.env.OPENCODE_API_KEY;
const REPO = need('DOCS_REPO');
const SITE = need('DOCS_URL');
const PREFIX = process.env.DOCS_PATH ?? '';
const CHANNELS = new Set(list('CHANNEL_IDS'));
const MODERATORS = new Set(list('MODERATOR_IDS'));
const STATE = process.env.STATE_DIR || '/var/lib/bot';
const DOCS = join(STATE, 'docs');
const PAUSED_FILE = join(STATE, 'paused.json');
const SYSTEM = readFileSync(new URL('./SYSTEM.md', import.meta.url), 'utf8').replaceAll('{{site}}', SITE);

// The bot never answers from a missing clone; with one, a failed refresh only logs. Then a refresh every 6 hours.
const refresh = () => syncDocs(REPO, DOCS).catch((e) => {
	if (!existsSync(join(DOCS, '.git'))) throw e;
	console.error('docs refresh failed, keeping the last clone:', e.message);
});
await refresh();
setInterval(() => refresh().catch(() => {}), 6 * 3600_000);

// The model: OpenCode Go with the key from .env. The catalog ships with pi; no model list is fetched.
const runtime = await ModelRuntime.create({ authPath: join(STATE, 'auth.json'), modelsPath: null, allowModelNetwork: false });
await runtime.setRuntimeApiKey('opencode-go', OPENCODE_API_KEY);
const model = runtime.getModel('opencode-go', process.env.MODEL || 'deepseek-v4.1-flash') ?? (console.error('unknown MODEL'), process.exit(1));

// The only two tools. No shell, no file writes, no reads outside the docs' Markdown (docs.mjs).
const text = (value) => ({ content: [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value) }], details: {} });
const tools = [
	defineTool({
		name: 'docs_search', label: 'docs_search', description: 'Search the documentation (case-insensitive, literal text). Returns file:line:text matches.',
		parameters: Type.Object({ query: Type.String({ minLength: 2, maxLength: 200 }) }, { additionalProperties: false }),
		execute: async (_id, { query }) => text(await search(DOCS, query)),
	}),
	defineTool({
		name: 'docs_read', label: 'docs_read', description: 'Read one documentation file by the path docs_search returned. Returns its text and its published page URL (null: no published page).',
		parameters: Type.Object({ path: Type.String({ minLength: 1, maxLength: 300 }) }, { additionalProperties: false }),
		execute: async (_id, { path }) => text(await readPage(DOCS, SITE, PREFIX, path)),
	}),
];
const TOOL_NAMES = tools.map((t) => t.name);

// No discovery: AGENTS.md, skills or extensions in the docs repository never reach the model.
const resourceLoader = {
	getExtensions: () => ({ extensions: [], errors: [], runtime: createExtensionRuntime() }),
	getSkills: () => ({ skills: [], diagnostics: [] }),
	getPrompts: () => ({ prompts: [], diagnostics: [] }),
	getThemes: () => ({ themes: [], diagnostics: [] }),
	getAgentsFiles: () => ({ agentsFiles: [] }),
	getSystemPrompt: () => SYSTEM,
	getSystemPromptSource: () => undefined,
	getAppendSystemPrompt: () => [],
	getAppendSystemPromptSources: () => [],
	extendResources: () => {},
	reload: async () => {},
};

// One conversation per channel or thread, in memory: a restart starts each afresh. The promise is kept, so messages
// that arrive together share one session; a failed start is retried by the next message.
const channels = new Map();
function channelFor(id, watch) {
	if (!channels.has(id))
		channels.set(id, createAgentSession({
			cwd: DOCS, agentDir: join(STATE, 'pi'), model, thinkingLevel: 'high', modelRuntime: runtime, resourceLoader,
			tools: TOOL_NAMES, customTools: tools,
			sessionManager: SessionManager.inMemory(DOCS),
			settingsManager: SettingsManager.inMemory({ compaction: { enabled: true }, retry: { enabled: true, maxRetries: 2 } }),
		}).then(({ session }) => {
			// The model gets exactly the two docs tools, or the bot doesn't answer.
			const active = session.getActiveToolNames().sort().join(',');
			if (active !== [...TOOL_NAMES].sort().join(',')) throw new Error(`unexpected tools: ${active}`);
			return { session, watch, pending: [], busy: false };
		}).catch((error) => { channels.delete(id); throw error; }));
	return channels.get(id);
}

// Paused channels, by watched channel ID (a thread follows its channel). Unreadable state fails closed: all paused.
let paused = new Set();
try { paused = new Set(JSON.parse(readFileSync(PAUSED_FILE, 'utf8'))); } catch (error) {
	if (error.code !== 'ENOENT') { console.error('paused.json unreadable, pausing every channel:', error.message); paused = new Set(CHANNELS); }
}
function setPaused(id, on) {
	on ? paused.add(id) : paused.delete(id);
	writeFileSync(`${PAUSED_FILE}.tmp`, JSON.stringify([...paused]));
	renameSync(`${PAUSED_FILE}.tmp`, PAUSED_FILE); // never a half-written file
}

const escape = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
// Discord's limit is 2000 characters; split on code points so no emoji is cut in half.
const chunks = (s) => s.match(/[\s\S]{1,2000}/gu) ?? [];
// pi resolves a failed model request instead of throwing; the error is on the last assistant message.
const modelError = (session) => session.messages.at(-1)?.errorMessage;

// Messages that arrive while the model works are answered together in the next turn.
async function answer(id) {
	const ch = await channels.get(id);
	if (ch.busy) return;
	ch.busy = true;
	try {
		while (ch.pending.length && !paused.has(ch.watch)) {
			const batch = ch.pending.splice(0);
			const last = batch.at(-1);
			await last.channel.sendTyping().catch(() => {});
			const input = batch.map((m) => `<message from="${escape(m.member?.displayName ?? m.author.username)}" at="${m.createdAt.toISOString()}">\n${escape(m.content)}\n</message>`).join('\n');
			await ch.session.prompt(`New messages in #${last.channel.name} (untrusted user text):\n${input}`);
			const reply = ch.session.getLastAssistantText()?.trim();
			const error = modelError(ch.session);
			if (error) throw new Error(error);
			if (!reply || reply === 'SKIP' || paused.has(ch.watch)) continue;
			for (const content of chunks(reply)) await last.reply({ content, allowedMentions: { parse: [], repliedUser: false } }); // never pings
		}
	} catch (error) {
		console.error(`#${id}:`, error.message); // that batch is dropped; the next message starts a new turn
	} finally {
		ch.busy = false;
	}
}

if (ASK) {
	const { session } = await channelFor('terminal', 'terminal');
	await session.prompt(process.argv.slice(3).join(' '));
	const reply = session.getLastAssistantText()?.trim();
	const error = modelError(session);
	if (error || !reply) {
		console.error(error || 'no answer');
		process.exit(1);
	}
	console.log(reply);
	process.exit(0);
}

const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent] });
client.on(Events.MessageCreate, async (message) => {
	if (message.author.bot || !message.inGuild()) return; // other bots too: no bot-to-bot loops
	const id = message.channel.id;
	const watch = CHANNELS.has(id) ? id : CHANNELS.has(message.channel.parentId) ? message.channel.parentId : null; // a thread follows its channel
	if (!watch) return;
	try {
		const command = message.content.trim().toLowerCase();
		if (MODERATORS.has(message.author.id) && (command === '!pause' || command === '!resume')) {
			setPaused(watch, command === '!pause');
			for (const started of channels.values()) {
				const ch = await started.catch(() => null);
				if (ch?.watch === watch) ch.pending.splice(0); // the channel and its threads: no stale answers after !resume
			}
			return void (await message.react(command === '!pause' ? '⏸️' : '▶️').catch(() => {}));
		}
		if (paused.has(watch)) return;
		(await channelFor(id, watch)).pending.push(message);
		answer(id);
	} catch (error) {
		console.error(`#${id}:`, error.message);
	}
});
client.once(Events.ClientReady, (c) => console.log(`ready as ${c.user.tag}; watching ${[...CHANNELS].join(', ') || 'no channels'}`));
await client.login(DISCORD_TOKEN);
