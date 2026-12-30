import * as fs from 'node:fs';
import { once } from 'node:events';
import { pipeline } from 'node:stream/promises';

import { STATUS_BAD_REQUEST, STATUS_NOT_FOUND, STATUS_SUCCESS } from './http.js';
import type { Context } from '../router.js';
import type { Transform } from 'node:stream';

// Send Static File To Client
export const streamStatic = async ({ req, res, signal }: Context, path: string, headers: Record<string, string>, transforms: Transform[]) => {
    // Check Request
    if (req.method !== 'GET') {
        res.writeHead(STATUS_BAD_REQUEST);
        return;
    }

    // Open File
    console.log(`Streaming Static File: ${path}`);
    const file = fs.createReadStream(path);

    // Stream File
    try {
        // Wait For File To Open
        try {
            await once(file, 'open', { signal });
        } catch {
            res.writeHead(STATUS_NOT_FOUND);
            return;
        }
        // Send Data
        res.writeHead(STATUS_SUCCESS, headers);
        await pipeline(file, ...transforms, res, {
            end: false,
            signal
        });
    } finally {
        // Close File
        file.destroy();
    }
};