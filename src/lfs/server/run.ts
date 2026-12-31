import * as path from 'node:path';
import { Readable, type Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createGzip, createZstdDecompress } from 'node:zlib';

import type { Context } from '../../router.js';
import {
    HEADER_ALLOWED_ENCODINGS,
    HEADER_ENCODING,
    HEADER_LENGTH,
    HEADER_RANGE,
    HEADER_TYPE,
    METHOD_POST,
    parseAllowedEncodings,
    STATUS_BAD_RANGE,
    STATUS_BAD_REQUEST,
    STATUS_NOT_FOUND,
    STATUS_SUCCESS
} from '../../util/http.js';
import {
    createLfsPath,
    GIT_LFS_COMPRESSED_OBJECT_EXTENSION,
    GIT_LFS_OBJECT_COMPRESSION_DISK,
    GIT_LFS_OBJECT_COMPRESSION_NETWORK
} from '../common.js';
import { streamStatic } from '../../util/static.js';
import { BASE_URL } from '../../config/server.js';
import { GIT_LFS_OPERATION, GIT_LFS_PATH } from '../../config/tools.js';
import {
    getRequestedLfsObjects,
    GIT_LFS_BATCH_API,
    GIT_LFS_BATCH_TYPE,
    processLfsBatch
} from './batch.js';
import { getLfsIndex } from './cache.js';
import { getRepo, getRepoDir, parseJson } from './request.js';

// Run LFS
export const runLfs = async (ctx: Context) => {
    // Parse URL
    const { target, req, res, signal } = ctx;
    const [originalRepo, oid] = target.split(GIT_LFS_OPERATION);
    if (typeof originalRepo !== 'string' || typeof oid !== 'string') {
        throw new Error();
    }
    const repo = getRepo(originalRepo);
    if (repo === undefined) {
        res.writeHead(STATUS_NOT_FOUND);
        return;
    }

    // Get Repository
    const dir = path.join(getRepoDir(repo), GIT_LFS_PATH);
    const data = await getLfsIndex(ctx, dir);

    // Operations
    if (req.method === METHOD_POST && oid === GIT_LFS_BATCH_API) {
        // Batch
        if (
            req.headers[HEADER_TYPE]?.toLowerCase() === GIT_LFS_BATCH_TYPE &&
            !(HEADER_ENCODING in req.headers)
        ) {
            // Parse + Verify Request
            const input = await parseJson(ctx);
            const requestedObjects = getRequestedLfsObjects(input);
            if (requestedObjects !== null) {
                // Process Request
                const base = `${BASE_URL}/${repo}${GIT_LFS_OPERATION}`;
                const out = processLfsBatch(base, requestedObjects, data);
                // Send Response
                res.writeHead(STATUS_SUCCESS, {
                    [HEADER_TYPE]: GIT_LFS_BATCH_TYPE,
                    [HEADER_LENGTH]: out.length
                });
                const stream = Readable.from([out]);
                await pipeline(stream, res, {
                    end: false,
                    signal
                });
                return;
            }
        }

        // Invalid Request
        res.writeHead(STATUS_BAD_REQUEST);
    } else {
        // Block Partial Requests
        // When the client sets this, it also disables compression.
        // Ask the client to re-send the request.
        if (HEADER_RANGE in req.headers) {
            // https://github.com/git-lfs/git-lfs/blob/b84b33847fe6458f36ef521534dc0eac953cb379/tq/basic_download.go#L143
            res.writeHead(STATUS_BAD_RANGE);
            return;
        }

        // Negotiate Compression
        const allowedEncodingsRaw = req.headers[HEADER_ALLOWED_ENCODINGS] ?? '';
        const allowedEncodings = parseAllowedEncodings(allowedEncodingsRaw);
        let encoding = GIT_LFS_OBJECT_COMPRESSION_DISK;
        const isEncodingValid = () => allowedEncodings.includes(encoding);
        const transforms: Transform[] = [];
        if (!isEncodingValid()) {
            // Server-side recompression.
            encoding = GIT_LFS_OBJECT_COMPRESSION_NETWORK;
            transforms.push(createZstdDecompress(), createGzip());
            if (!isEncodingValid()) {
                // You do not want this.
                res.writeHead(STATUS_BAD_REQUEST);
                return;
            }
        }

        // Download
        const size = data.get(oid);
        if (size === undefined) {
            res.writeHead(STATUS_NOT_FOUND);
            return;
        }
        const file = path.join(dir, createLfsPath(oid) + GIT_LFS_COMPRESSED_OBJECT_EXTENSION);
        await streamStatic(ctx, file, { [HEADER_ENCODING]: encoding }, transforms);
    }
};
