import * as path from 'node:path';

// Index File
export const GIT_LFS_INDEX = 'index.json';
export type GitLfsIndex = [string, number][];
export type GitLfsIndexMap = Map<string, number>;

// Compressed Objects
export const GIT_LFS_OBJECT_COMPRESSION_DISK = 'zstd';
export const GIT_LFS_OBJECT_COMPRESSION_NETWORK = 'gzip';
export const GIT_LFS_COMPRESSED_OBJECT_EXTENSION = '.zst';

// Create Path From Hash
export const createLfsPath = (hash: string): string => {
    // https://github.com/git-lfs/git-lfs/blob/main/docs/spec.md
    return path.join(hash.substring(0, 2), hash.substring(2, 4), hash);
};
