// An OpenAI-compatible chat API that answers every request with "pong", so an agent can run a whole turn without a provider.
import { createServer } from 'node:http';

const event = (delta, finish_reason) =>
	`data: ${JSON.stringify({ id: 'ci', object: 'chat.completion.chunk', created: 0, model: 'ci', choices: [{ index: 0, delta, finish_reason }] })}\n\n`;
createServer((_request, response) => {
	response.writeHead(200, { 'content-type': 'text/event-stream' });
	response.end(`${event({ role: 'assistant', content: 'pong' }, null)}${event({}, 'stop')}data: [DONE]\n\n`);
}).listen(18999, '127.0.0.1');
