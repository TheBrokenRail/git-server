import { spawn } from 'node:child_process';
import type { IncomingMessage, OutgoingHttpHeaders, ServerResponse } from 'node:http';

import { makeUrl } from './constants.js';

// Constants
const HEADER_DELIMITER = ':';
const HEADER_SEPARATORS = ['\r\n', '\n'];
const HEADER_ENDS = HEADER_SEPARATORS.map(separator => separator.repeat(2));
const STATUS_HEADER = 'status';
const STATUS_SUCCESS = 200;
const STATUS_ERROR = 500;

// Run CGI Binary
export const runCgi = (req: IncomingMessage, res: ServerResponse, executable: string, env: Record<string, string>) => {
    // Start Process
    const url = makeUrl(req.url);
    const child = spawn(executable, [], {
        env: {
            ...process.env,
            ...env,
            GATEWAY_INTERFACE: 'CGI/1.1',
            SERVER_PROTOCOL: `HTTP/${req.httpVersion}`,
            SERVER_NAME: url.hostname,
            SERVER_PORT: url.port,
            HTTP_HOST: url.host,
            REQUEST_METHOD: req.method ?? 'GET',
            REQUEST_URI: url.pathname + url.search,
            QUERY_STRING: url.search.slice(1),
            REMOTE_ADDR: req.socket.remoteAddress ?? '',
            SCRIPT_FILENAME: executable,
            SCRIPT_NAME: '',
            PATH_INFO: url.pathname,
            CONTENT_TYPE: req.headers['content-type'] ?? '',
            CONTENT_LENGTH: req.headers['content-length'] ?? '0'
        },
        stdio: ['pipe', 'pipe', 'inherit'],
    });

    // Collect Response Headers
    let headers = Buffer.alloc(0);
    let responseStarted = false;

    // Handle Data
    child.stdout.on('data', (chunk: Buffer) => {
        if (!responseStarted) {
            // Buffer Headers
            headers = Buffer.concat([headers, chunk]);
            const end = HEADER_ENDS.find(end => headers.includes(end));
            if (end === undefined) {
                return;
            }
            const index = headers.indexOf(end);

            // Found Start Of Body
            const headerText = headers.subarray(0, index).toString();
            const body = headers.subarray(index + end.length);

            // Gather Headers
            const seperator = HEADER_SEPARATORS[HEADER_ENDS.indexOf(end)]!;
            const responseHeaders: OutgoingHttpHeaders = {};
            for (const line of headerText.split(seperator)) {
                const colon = line.indexOf(HEADER_DELIMITER);
                if (colon === -1) {
                    continue;
                }
                const key = line.slice(0, colon).trim().toLowerCase();
                const value = line.slice(colon + 1).trim();
                if (key === STATUS_HEADER) {
                    const status = (value.split(' ')[0] ?? '').trim();
                    res.statusCode = status.length > 0 ? Number(status) : STATUS_ERROR;
                } else {
                    responseHeaders[key] = value;
                }
            }

            // Write Data
            res.writeHead(res.statusCode, responseHeaders);
            responseStarted = true;
            if (body.length) {
                res.write(body);
            }
        } else {
            // Write Body
            res.write(chunk);
        }
    });

    // Handle Errors
    child.on('error', err => {
        const message = 'CGI Error';
        console.error(`${message}:`, err);
        if (!res.headersSent) {
            res.writeHead(STATUS_ERROR);
            res.end(`${message}!`);
        } else {
            res.destroy();
        }
    });
    child.on('close', code => {
        if (!responseStarted && !res.headersSent) {
            res.writeHead(code === 0 ? STATUS_SUCCESS : STATUS_ERROR);
        }
        res.end();
    });
    res.on('close', () => {
        if (!res.writableEnded) {
            child.kill();
        }
    });
    child.stdin.on('error', () => {});

    // Pipe Data
    req.pipe(child.stdin);
}