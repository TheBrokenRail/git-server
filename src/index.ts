import * as http from 'node:http';
import { addAbortSignal } from 'node:stream';

import { STATUS_ERROR } from './util/http.js';
import { run } from './router.js';
import { BASE_URL, makeUrl, PORT } from './config/server.js';

// Request Timeout
const REQUEST_TIMEOUT = 30000;

// Create Server
const server = http.createServer(async (req, res) => {
    // Handle Aborts
    const controller = new AbortController();
    for (const stream of [req, res]) {
        addAbortSignal(controller.signal, stream);
    }

    // Timeout
    req.setTimeout(REQUEST_TIMEOUT, () => controller.abort());

    // Parse Request URL
    const url = makeUrl(req.url);
    const target = url.pathname.replace(/^[/\\]+/, '');
    console.log(`Request URL: ${target}`);

    // Error Handling
    try {
        // Run
        await run({
            req,
            url,
            target,
            res,
            signal: controller.signal
        });
    } catch (e) {
        // Handle Error
        console.error(`Error: ${target}:`, e);
        if (!res.headersSent && !res.destroyed && !res.writableEnded) {
            res.writeHead(STATUS_ERROR);
        }
    } finally {
        // Finish Request
        if (!res.destroyed && !res.writableEnded) {
            res.end();
        }
        controller.abort();
    }
});

// Start
server.listen(PORT, () => {
    console.log(`Listening: ${BASE_URL}`);
});
