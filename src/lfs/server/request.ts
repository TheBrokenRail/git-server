import * as path from 'node:path';
import { existsSync } from 'node:fs';

import type { Context } from '../../router.js';
import { createPromise, register } from '../../util/events.js';
import { ROOT } from '../../config/server.js';
import { GIT_SUFFIX } from '../../config/tools.js';

// Parse JSON
export const parseJson = ({ req, signal }: Context) =>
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

// Get Correct Repository Path
export const getRepoDir = (repo: string) =>
    path.join(ROOT, ...repo.split('/'));
export const getRepo = (repo: string) => {
    repo = repo.trim();
    if (repo.length === 0) {
        return undefined;
    }
    if (repo.endsWith(GIT_SUFFIX)) {
        repo = repo.slice(0, -GIT_SUFFIX.length);
    }
    const options = [
        repo,
        repo + GIT_SUFFIX
    ];
    return options.find(dir => existsSync(getRepoDir(dir)));
};