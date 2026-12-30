import { type ChildProcessByStdio, spawn } from 'node:child_process';
import type { Readable, Writable } from 'node:stream';

import type { Context } from '../../router.js';
import { createPromise, register } from '../events.js';
import { HEADER_TYPE } from '../http.js';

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
export const execCgi = async ({ req, url, signal }: Context, executable: string, env: Record<string, string>): Promise<ChildInfo> => {
    // Spawn
    console.log(`Running CGI Binary: ${executable}`);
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
            CONTENT_TYPE: req.headers[HEADER_TYPE] ?? undefined
        },
        stdio: ['pipe', 'pipe', 'inherit'],
        signal
    });

    // Register Event Listeners
    child.on('error', () => {
        // Ignore Uncaught Errors
    });
    // This intentionally ignores aborts.
    // Because "kill" may use it after an abort.
    const closed = createPromise<ExitStatus>(null, (resolve, _, addCleanup) => {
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

// Kill Timeout
// Maximum time allowed for a process to gracefully exit.
const KILL_TIMEOUT = 1000;

// Kill A Process
export const kill = async ({ child, closed }: ChildInfo) => {
    // Check If Already Dead
    const isDead = () => child.exitCode !== null || child.signalCode !== null;
    if (isDead()) {
        await closed;
        return;
    }

    // Kill Nicely
    child.kill('SIGTERM');
    const controller = new AbortController();
    await Promise.race([
        closed,
        createPromise<void>(controller.signal, (resolve, _, addCleanup) => {
            const timer = setTimeout(resolve, KILL_TIMEOUT);
            addCleanup(() => clearTimeout(timer));
        })
    ]);
    controller.abort();

    // Make Sure It Is Dead
    if (!isDead()) {
        child.kill('SIGKILL');
    }
    await closed;
};

// Wait For Process To Exit
export const wait = async (closed: Promise<ExitStatus>, abortSignal: AbortSignal) => {
    const [code, signal] = await Promise.race([
        closed,
        // Explicitly listen for aborts, since "closed" does not.
        createPromise<never>(abortSignal, () => {})
    ]);
    const makeMessage = (type: string, value: unknown) => `CGI Exited With ${type}: ${value}`;
    if (code !== null && code !== 0) {
        throw new Error(makeMessage('Code', code));
    } else if (signal !== null) {
        throw new Error(makeMessage('Signal', signal));
    }
};