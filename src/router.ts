import type { IncomingMessage, ServerResponse } from 'node:http';
import { join } from 'node:path';

import { BASE_ENV, GIT_ENV } from './config/env.js';
import {
    CGIT_ASSETS,
    CGIT_BINARY,
    CGIT_ROOT,
    GIT_BACKEND_BINARY,
    GIT_LFS_OPERATION,
    GIT_OPERATIONS
} from './config/tools.js';
import { HEADER_GIT_PROTOCOL } from './util/http.js';
import { runCgi } from './util/cgi/run.js';
import { runLfs } from './lfs/server/run.js';
import { streamStatic } from './util/static.js';

// Request Context
export type Context = {
    // Request
    req: IncomingMessage;
    url: URL;
    target: string;
    // Response
    res: ServerResponse;
    // Handle Cancellation
    signal: AbortSignal;
};

// Route Request
export const run = async (ctx: Context) => {
    if (GIT_OPERATIONS.some(operation => ctx.target.endsWith(operation))) {
        // Git HTTP Backend
        const env: Record<string, string> = { ...GIT_ENV };
        const protocol = ctx.req.headers[HEADER_GIT_PROTOCOL];
        if (typeof protocol === 'string') {
            env['HTTP_GIT_PROTOCOL'] = protocol;
        }
        await runCgi(ctx, GIT_BACKEND_BINARY, env);
    } else if (ctx.target.includes(GIT_LFS_OPERATION)) {
        // Git LFS
        await runLfs(ctx);
    } else if (CGIT_ASSETS.includes(ctx.target)) {
        // oxlint-disable-next-line capitalized-comments
        // cgit Assets
        const file = join(CGIT_ROOT, ctx.target);
        await streamStatic(ctx, file, {}, []);
    } else {
        // oxlint-disable-next-line capitalized-comments
        // cgit
        await runCgi(ctx, CGIT_BINARY, BASE_ENV);
    }
};
