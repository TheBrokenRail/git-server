// Index File Name
export const GIT_LFS_INDEX = 'index.json';

// Compressed Objects
export const GIT_LFS_OBJECT_COMPRESSION = 'zstd';
export const GIT_LFS_COMPRESSED_OBJECT_EXTENSION = '.zst';

// Create Path From Hash
export const createLfsPath = (hash: string): string => {
    // https://github.com/git-lfs/git-lfs/blob/main/docs/spec.md
    return `${hash.substring(0, 2)}/${hash.substring(2, 4)}/${hash}`;
}