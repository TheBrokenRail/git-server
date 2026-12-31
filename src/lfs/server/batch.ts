import type { GitLfsIndexMap } from '../common.js';
import { STATUS_NOT_FOUND } from '../../util/http.js';

// Request Information
export const GIT_LFS_BATCH_API = 'batch';
export const GIT_LFS_BATCH_TYPE = 'application/vnd.git-lfs+json; charset=utf-8';
const GIT_LFS_BATCH_OPERATION_KEY = 'operation';
const GIT_LFS_BATCH_OPERATION_VALUE = 'download';
const GIT_LFS_BATCH_TRANSFER_TYPE = 'basic';
const GIT_LFS_BATCH_HASH_KEY = 'hash_algo';
const GIT_LFS_BATCH_HASH_VALUE = 'sha256';
const GIT_LFS_BATCH_OBJECTS_KEY = 'objects';
const GIT_LFS_BATCH_OBJECT_MISSING = 'Object does not exist';
const GIT_LFS_BATCH_OBJECT_HASH_KEY = 'oid';
const GIT_LFS_BATCH_OBJECT_SIZE_KEY = 'size';

// Get Objects From Request
export const getRequestedLfsObjects = (input: unknown): unknown[] | null => {
    if (
        // Is An Object
        input !== null &&
        typeof input === 'object' &&
        !Array.isArray(input) &&
        // Is The Correct Operation
        GIT_LFS_BATCH_OPERATION_KEY in input &&
        input[GIT_LFS_BATCH_OPERATION_KEY] === GIT_LFS_BATCH_OPERATION_VALUE &&
        'transfers' in input &&
        Array.isArray(input.transfers) &&
        input.transfers.includes(GIT_LFS_BATCH_TRANSFER_TYPE) &&
        GIT_LFS_BATCH_HASH_KEY in input &&
        input[GIT_LFS_BATCH_HASH_KEY] === GIT_LFS_BATCH_HASH_VALUE &&
        // Contains Objects
        GIT_LFS_BATCH_OBJECTS_KEY in input
    ) {
        const { objects } = input;
        if (Array.isArray(objects)) {
            return objects;
        }
    }
    return null;
};

// Response Type
type GitLfsBatchObjectBase = {
    [GIT_LFS_BATCH_OBJECT_HASH_KEY]: string;
    [GIT_LFS_BATCH_OBJECT_SIZE_KEY]: number;
};
type GitLfsBatchObjectSuccess = GitLfsBatchObjectBase & {
    actions: {
        [GIT_LFS_BATCH_OPERATION_VALUE]: {
            href: string;
        };
    };
};
type GitLfsBatchObjectMissing = GitLfsBatchObjectBase & {
    error: {
        code: typeof STATUS_NOT_FOUND;
        message: typeof GIT_LFS_BATCH_OBJECT_MISSING;
    };
};
type GitLfsBatchResponse = {
    transfer: typeof GIT_LFS_BATCH_TRANSFER_TYPE;
    [GIT_LFS_BATCH_HASH_KEY]: typeof GIT_LFS_BATCH_HASH_VALUE;
    [GIT_LFS_BATCH_OBJECTS_KEY]: (GitLfsBatchObjectSuccess | GitLfsBatchObjectMissing)[];
};

// Process "batch" API
export const processLfsBatch = (base: string, request: unknown[], objects: GitLfsIndexMap) => {
    const out: GitLfsBatchResponse = {
        transfer: GIT_LFS_BATCH_TRANSFER_TYPE,
        hash_algo: GIT_LFS_BATCH_HASH_VALUE,
        objects: []
    };
    for (const object of request) {
        if (
            object !== null &&
            typeof object === 'object' &&
            !Array.isArray(object) &&
            GIT_LFS_BATCH_OBJECT_HASH_KEY in object &&
            GIT_LFS_BATCH_OBJECT_SIZE_KEY in object
        ) {
            const { oid, size } = object;
            if (typeof oid === 'string' && typeof size === 'number') {
                // Found Valid Object!
                if (objects.get(oid) === size) {
                    out.objects.push({
                        oid,
                        size,
                        actions: {
                            download: {
                                href: base + oid
                            }
                        }
                    });
                } else {
                    out.objects.push({
                        oid,
                        size,
                        error: {
                            code: STATUS_NOT_FOUND,
                            message: GIT_LFS_BATCH_OBJECT_MISSING
                        }
                    });
                }
            }
        }
    }
    return JSON.stringify(out);
};
