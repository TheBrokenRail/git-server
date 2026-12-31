import { type ChildProcessByStdio, spawn } from 'node:child_process';
import type { Readable, Writable } from 'node:stream';

import type { Context } from '../../router.js';
import { createPromise, register } from '../events.js';
import { HEADER_TYPE, METHOD_GET } from '../http.js';

// Exit Status
// https://nodejs.org/api/child_process.html#event-close
type ExitStatus = [number | null, NodeJS.Signals | null];

// Process Information
export type Child = ChildProcessByStdio<Writable, Readable, null>;
type ChildInfo = {
    child: Child;
    closed: Promise<ExitStatus>;
};

// Execute CGI Binary
export const execCgi = async (
    { req, url, signal }: Context,
    executable: string,
    env: Record<string, string>
): Promise<ChildInfo> => {
    // Spawn
    console.log(`Running CGI Binary: ${executable}`);
    const child = spawn(executable, [], {
        env: {
            ...process.env,
            ...env,
            // Standard CGI Variables
            GATEWAY_INTERFACE: 'CGI/1.1',
            SERVER_PROTOCOL: `HTTP/${req.httpVersion}`,
            SERVER_NAME: url.hostname,
            SERVER_PORT: url.port,
            REQUEST_METHOD: req.method ?? METHOD_GET,
            QUERY_STRING: url.search.slice(1),
            REMOTE_ADDR: req.socket.remoteAddress ?? '',
            SCRIPT_NAME: '',
            PATH_INFO: url.pathname,
            CONTENT_TYPE: req.headers[HEADER_TYPE] ?? undefined,
            // Non-Standard CGI Variables
            HTTP_HOST: url.host,
            REQUEST_URI: url.pathname + url.search,
            SCRIPT_FILENAME: executable
        },
        stdio: ['pipe', 'pipe', 'inherit'],
        // Kill Using Abort Signal
        killSignal: 'SIGKILL',
        signal
    });

    // Register Event Listeners
    child.on('error', () => {
        // Ignore Uncaught Errors
    });
    const closed = createPromise<ExitStatus>(signal, (resolve, _, addCleanup) => {
        register(addCleanup, child, 'close', (...args: ExitStatus) => resolve(args));
    });

    // Wait For It To Spawn
    await createPromise<void>(signal, (resolve, reject, addCleanup) => {
        register(addCleanup, child, 'spawn', resolve);
        register(addCleanup, child, 'error', reject);
    });

    // Return
    return {
        child,
        closed
    };
};

// Wait For Process To Exit
export const wait = async (closed: Promise<ExitStatus>) => {
    const [code, signal] = await closed;
    const makeMessage = (type: string, value: unknown) => `CGI Exited With ${type}: ${value}`;
    if (code !== null && code !== 0) {
        throw new Error(makeMessage('Code', code));
    } else if (signal !== null) {
        throw new Error(makeMessage('Signal', signal));
    }
};
