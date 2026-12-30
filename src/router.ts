import type { IncomingMessage, ServerResponse } from 'node:http';
import * as path from 'node:path';

import { runCgi } from './util/cgi/run.js';
import { BASE_ENV, GIT_ENV } from './config/env.js';
import { streamStatic } from './util/static.js';
import { runLfs } from './lfs/server/run.js';
import {
    CGIT_ASSETS,
    CGIT_BINARY,
    CGIT_ROOT,
    GIT_BACKEND_BINARY,
    GIT_LFS_OPERATION,
    GIT_OPERATIONS
} from './config/tools.js';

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
        await runCgi(ctx, GIT_BACKEND_BINARY, GIT_ENV);
    } else if (ctx.target.includes(GIT_LFS_OPERATION)) {
        // Git LFS
        await runLfs(ctx);
    } else if (CGIT_ASSETS.includes(ctx.target)) {
        // cgit Assets
        const file = path.join(CGIT_ROOT, ctx.target);
        await streamStatic(ctx, file, {}, []);
    } else {
        // cgit
        await runCgi(ctx, CGIT_BINARY, BASE_ENV);
    }
};