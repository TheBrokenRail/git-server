import { createReadStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { stat } from 'node:fs/promises';

import {
    HEADER_LENGTH,
    METHOD_GET_LIKE,
    METHOD_HEAD,
    STATUS_BAD_REQUEST,
    STATUS_NOT_FOUND,
    STATUS_SUCCESS
} from './http.js';
import type { Context } from '../router.js';
import type { Transform } from 'node:stream';

// Send Static File To Client
export const streamStatic = async (
    { req, res, signal }: Context,
    path: string,
    headers: Record<string, string>,
    transforms: Transform[]
) => {
    // Check Request
    const method = req.method ?? '';
    if (!METHOD_GET_LIKE.includes(method)) {
        res.writeHead(STATUS_BAD_REQUEST);
        return;
    }

    // Open File
    console.log(`Streaming Static File: ${path}`);
    try {
        // Make Sure File Exists + Get Size
        const { size } = await stat(path);
        if (transforms.length === 0) {
            headers[HEADER_LENGTH] = size.toString();
        }
    } catch {
        res.writeHead(STATUS_NOT_FOUND);
        return;
    }
    const file = createReadStream(path);

    // Stream File
    try {
        res.writeHead(STATUS_SUCCESS, headers);
        if (method !== METHOD_HEAD) {
            await pipeline(file, ...transforms, res, {
                end: false,
                signal
            });
        }
    } finally {
        // Close File
        file.destroy();
    }
};
