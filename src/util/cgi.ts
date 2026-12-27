import { spawn } from 'node:child_process';
import type { IncomingMessage, ServerResponse } from 'node:http';

import { makeUrl, STATUS_ERROR, STATUS_SUCCESS } from './constants.js';

// Constants
const HEADER_DELIMITER = ':';
const HEADER_SEPARATORS = ['\r\n', '\n'];
const HEADER_ENDS = HEADER_SEPARATORS.map(separator => separator.repeat(2));
const STATUS_HEADER = 'status';
const EMPTY_BUFFER = Buffer.alloc(0);
const TIMEOUT = 10000;

// Run CGI Binary
export const runCgi = (req: IncomingMessage, res: ServerResponse, executable: string, env: Record<string, string>) => {
    // Start Process
    console.log(`Running CGI Binary: ${executable}`);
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

    // Kill Process
    const timeouts: NodeJS.Timeout[] = [];
    const clearTimeouts = () => {
        timeouts.forEach(clearTimeout);
        timeouts.length = 0;
    };
    child.on('exit', clearTimeouts);
    let killed = false;
    const kill = () => {
        if (killed || child.pid === undefined || child.exitCode !== null || child.signalCode !== null) {
            // Either:
            // - Kill Signal Already Sent
            // - Process Never Started
            // - Process Already Terminated
            return;
        }
        killed = true;
        child.kill('SIGTERM');
        timeouts.push(setTimeout(() => {
            child.kill('SIGKILL');
        }, TIMEOUT));
    };

    // Ending Response
    let finished = false;
    const end = () => {
        if (!finished) {
            finished = true;
            if (!res.destroyed && !res.writableEnded) {
                res.end();
            }
            clearTimeouts();
            kill();
        }
    };

    // Status Code
    const setStatus = (code: number) => {
        if (!finished && !res.headersSent && !res.destroyed && !res.writableEnded) {
            res.writeHead(code);
        }
    };
    const finish = (code: number) => {
        setStatus(code);
        end();
    };
    const fail = () => finish(STATUS_ERROR);
    timeouts.push(setTimeout(() => {
        if (!finished) {
            fail();
        }
    }, TIMEOUT));

    // Handle Unexpected Closes
    for (const type of ['error', 'aborted'] as const) {
        req.on(type, fail);
    }
    for (const type of ['error', 'close'] as const) {
        res.on(type, end);
    }

    // Handle Errors
    child.on('error', err => {
        console.error('CGI Error:', err);
        fail();
    });
    child.stdin.on('error', () => {});

    // Read Headers
    let headers = EMPTY_BUFFER;
    const dataEvent = 'data';
    const { stdout } = child;
    const dataHandler = (chunk: Buffer) => {
        if (finished || res.destroyed || res.writableEnded) {
            stdout.off(dataEvent, dataHandler);
            return;
        }

        // Buffer Headers
        headers = Buffer.concat([headers, chunk]);
        const end = HEADER_ENDS.find(end => headers.includes(end));
        if (end === undefined) {
            return;
        }
        const index = headers.indexOf(end);

        // Split Buffer Into Headers + Start Of Body
        const headerText = headers.subarray(0, index).toString();
        const body = headers.subarray(index + end.length);
        headers = EMPTY_BUFFER;

        // Gather Headers
        const seperator = HEADER_SEPARATORS[HEADER_ENDS.indexOf(end)]!;
        let statusCode = STATUS_SUCCESS;
        for (const line of headerText.split(seperator)) {
            const colon = line.indexOf(HEADER_DELIMITER);
            if (colon === -1) {
                continue;
            }
            const key = line.slice(0, colon).trim().toLowerCase();
            const value = line.slice(colon + 1).trim();
            if (key === STATUS_HEADER) {
                const status = (value.split(' ')[0] ?? '').trim();
                statusCode = status.length > 0 ? Number(status) : STATUS_ERROR;
            } else {
                res.setHeader(key, value);
            }
        }

        // Write Data
        setStatus(statusCode);
        if (body.length > 0) {
            res.write(body);
        }
        stdout.off(dataEvent, dataHandler);
        stdout.pipe(res);
    };
    stdout.on(dataEvent, dataHandler);

    // Handle Process Close
    child.on('close', code => {
        finish(code === 0 ? STATUS_SUCCESS : STATUS_ERROR);
    });

    // Pipe Request To Process
    req.pipe(child.stdin);
}