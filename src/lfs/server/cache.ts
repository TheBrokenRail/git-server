import { join } from 'node:path';
import { readFile } from 'node:fs/promises';

import { GIT_LFS_INDEX, type GitLfsIndex, type GitLfsIndexMap } from '../common.js';
import type { Context } from '../../router.js';

// Cache LFS Indices
const cache = new Map<string, GitLfsIndexMap>();
export const getLfsIndex = async ({ signal }: Context, dir: string) => {
    if (cache.has(dir)) {
        return cache.get(dir)!;
    }
    // Read Index
    const indexFile = join(dir, GIT_LFS_INDEX);
    console.log(indexFile);
    const index = await (async () => {
        try {
            const data = await readFile(indexFile, {
                encoding: 'utf8',
                signal
            });
            // oxlint-disable-next-line typescript/no-unsafe-type-assertion
            return JSON.parse(data) as GitLfsIndex;
        } catch (e) {
            console.error(e);
            return null;
        }
    })();
    if (index === null) {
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
