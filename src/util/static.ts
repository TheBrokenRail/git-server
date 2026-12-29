import * as fs from 'node:fs';
import { once } from 'node:events';
import { pipeline } from 'node:stream/promises';

import { STATUS_NOT_FOUND } from './constants.js';
import type { Context } from '../router.js';

// Send Static File To Client
export const streamStatic = async ({ res, signal }: Context, path: string) => {
    console.log(`Streaming Static File: ${path}`);
    const file = fs.createReadStream(path);

    // Stream File
    try {
        // Wait For File To Open
        try {
            await once(file, 'open', { signal });
        } catch {
            if (!res.destroyed && !res.writableEnded && !res.headersSent) {
                res.writeHead(STATUS_NOT_FOUND);
            }
            return;
        }
        // Send Data
        await pipeline(file, res, {
            signal,
            end: false
        });
    } finally {
        // Close File
        file.destroy();
    }
};