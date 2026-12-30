import * as path from 'node:path';
import * as fs from 'node:fs/promises';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

import type { Context } from '../router.js';
import {
    HEADER_ENCODING, HEADER_TYPE,
    STATUS_BAD_REQUEST,
    STATUS_NOT_FOUND, STATUS_SUCCESS
} from '../util/http.js';
import {
    createLfsPath,
    GIT_LFS_COMPRESSED_OBJECT_EXTENSION,
    GIT_LFS_INDEX,
    GIT_LFS_OBJECT_COMPRESSION,
    type GitLfsIndex, type GitLfsIndexMap
} from './util.js';
import { streamStatic } from '../util/static.js';
import { createPromise, register } from '../util/events.js';
import { BASE_URL, ROOT } from '../config/server.js';
import { GIT_LFS_OPERATION, GIT_LFS_PATH } from '../config/tools.js';
import { getRequestedLfsObjects, GIT_LFS_BATCH_API, GIT_LFS_BATCH_TYPE, processLfsBatch } from './batch.js';

// Cache LFS Indices
const cache: Map<string, GitLfsIndexMap> = new Map();
const get = async ({ signal }: Context, dir: string) => {
    if (cache.has(dir)) {
        return cache.get(dir)!;
    }
    // Read Index
    const indexFile = path.join(dir, GIT_LFS_INDEX);
    let index: GitLfsIndex;
    try {
        const data = await fs.readFile(indexFile, {
            encoding: 'utf8',
            signal
        });
        index = JSON.parse(data) as GitLfsIndex;
    } catch {
        // Missing/Invalid Index
        // Assume No LFS Objects
        return new Map();
    }
    // Store Data
    const map: GitLfsIndexMap = new Map();
    for (const [oid, size] of index) {
        map.set(oid, size);
    }
    cache.set(dir, map);
    return map;
};

// Parse JSON
const parseJson = ({ req, signal }: Context) =>
    createPromise<unknown>(signal, (resolve, reject, addCleanup) => {
        const chunks: Buffer[] = [];
        register(addCleanup, req, 'data', (chunk: Buffer) => {
            chunks.push(chunk);
        });
        register(addCleanup, req, 'error', reject);
        register(addCleanup, req, 'end', () => {
            const text = Buffer.concat(chunks).toString('utf8');
            try {
                resolve(JSON.parse(text));
            } catch (e) {
                reject(e instanceof Error ? e : new Error());
            }
        });
    });

// Run LFS
export const runLfs = async (ctx: Context) => {
    // Parse URL
    const { target, req, res, signal } = ctx;
    const parts = target.split(GIT_LFS_OPERATION);
    if (typeof parts[0] !== 'string' || typeof parts[1] !== 'string') {
        throw new Error();
    }
    const [repo, oid] = parts;

    // Get Repository
    const dir = path.join(ROOT, ...repo.split('/'), GIT_LFS_PATH);
    const data = await get(ctx, dir);

    // Operations
    if (req.method === 'POST' && oid === GIT_LFS_BATCH_API) {
        // Batch
        if (req.headers[HEADER_TYPE]?.toLowerCase() === GIT_LFS_BATCH_TYPE) {
            const input = await parseJson(ctx);
            const requestedObjects = getRequestedLfsObjects(input);
            if (requestedObjects !== null) {
                // Valid Request
                const base = BASE_URL + repo + GIT_LFS_OPERATION;
                const out = processLfsBatch(base, requestedObjects, data);
                res.writeHead(STATUS_SUCCESS, {
                    [HEADER_TYPE]: GIT_LFS_BATCH_TYPE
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
        // Download
        const size = data.get(parts[1]);
        if (size === undefined) {
            ctx.res.writeHead(STATUS_NOT_FOUND);
            return;
        }
        const file = path.join(dir, createLfsPath(parts[1]) + GIT_LFS_COMPRESSED_OBJECT_EXTENSION);
        await streamStatic(ctx, file, {
            [HEADER_ENCODING]: GIT_LFS_OBJECT_COMPRESSION
        });
    }
};