import { pipeline } from 'node:stream/promises';
import { createGunzip } from 'node:zlib';

import { type Child, execCgi, kill, wait } from './exec.js';
import { readHeaders } from './headers.js';
import { timeout } from './timeout.js';
import type { Context } from '../../router.js';
import type { Transform } from 'node:stream';

// Actually Handle Request/Response
const runCgiInternal = async ({ req, res, signal }: Context, child: Child) => {
    // Pipe Request To Process
    const requestTransforms: Transform[] = [];
    if (req.headers['content-encoding']?.toLowerCase() === 'gzip') {
        requestTransforms.push(createGunzip());
    }
    const request = pipeline(req, ...requestTransforms, child.stdin, { signal });

    // Read Headers
    const headers = await Promise.race([
        readHeaders(child.stdout, signal),
        // This makes sure errors are handled.
        request.then(() => new Promise<never>(() => {}))
    ]);
    res.writeHead(headers.statusCode, headers.headers);

    // Write Response
    if (headers.firstBodyChunk.length > 0) {
        res.write(headers.firstBodyChunk);
    }
    const response = pipeline(child.stdout, res, {
        signal,
        end: false
    });

    // Wait For It To Finish
    await Promise.all([
        request,
        response
    ]);
};

// Run CGI Binary
export const runCgi = async (ctx: Context, executable: string, env: Record<string, string>) => {
    // Start Process
    const info = await execCgi(ctx, executable, env);

    // Process Request
    try {
        // Run With Timeout
        await Promise.race([
            Promise.all([
                runCgiInternal(ctx, info.child),
                wait(info.closed)
            ]),
            timeout(true, ctx.signal)
        ]);
    } finally {
        // Make Sure Process Is Dead
        await kill(info);
    }
}