import type { Transform } from 'node:stream';
import { createGunzip } from 'node:zlib';
import { pipeline } from 'node:stream/promises';

import { type Child, execCgi, wait } from './exec.js';
import { HEADER_ENCODING, STATUS_BAD_REQUEST } from '../http.js';
import type { Context } from '../../router.js';
import { readHeaders } from './headers.js';

// Actually Handle Request/Response
const runCgiInternal = async ({ req, res, signal }: Context, child: Child) => {
    // Pipe Request To Process
    const requestTransforms: Transform[] = [];
    const requestEncoding = (req.headers[HEADER_ENCODING] ?? '').toLowerCase().trim();
    if (requestEncoding === 'gzip') {
        requestTransforms.push(createGunzip());
    } else if (requestEncoding.length > 0) {
        // Unsupported Encoding
        res.writeHead(STATUS_BAD_REQUEST);
        return;
    }
    const request = pipeline(req, ...requestTransforms, child.stdin, { signal });

    // Read Headers
    const headers = await Promise.race([
        readHeaders(child.stdout, signal),
        // This makes sure errors are handled.
        // oxlint-disable-next-line promise/avoid-new no-empty-function
        request.then(() => new Promise<never>(() => {}))
    ]);
    res.writeHead(headers.statusCode, headers.headers);

    // Write Response
    if (headers.firstBodyChunk.length > 0) {
        res.write(headers.firstBodyChunk);
    }
    const response = pipeline(child.stdout, res, {
        end: false,
        signal
    });

    // Wait For It To Finish
    await Promise.all([request, response]);
};

// Run CGI Binary
export const runCgi = async (ctx: Context, executable: string, env: Record<string, string>) => {
    // Start Process
    const info = await execCgi(ctx, executable, env);

    // Process Request
    await Promise.all([runCgiInternal(ctx, info.child), wait(info.closed)]);
};
