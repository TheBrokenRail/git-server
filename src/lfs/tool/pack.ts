import { basename, join } from 'node:path';
import { rmSync, statSync, writeFileSync } from 'node:fs';

import {
    GIT_LFS_COMPRESSED_OBJECT_EXTENSION,
    GIT_LFS_INDEX,
    type GitLfsIndex,
    createLfsPath
} from '../common.js';
import { Tracker, execTool, getObjects } from './util.js';
import { GIT_LFS_PATH } from '../../config/tools.js';

// Flags
const isSet = (name: string) => process.argv.includes(`--${name}`);
const deleteUncompressed = isSet('rm');
const dontCompress = isSet('no-compress');

// Get Specified Repository
const [, , root] = process.argv;
if (root === undefined) {
    throw new Error('Missing Repository');
}
const lfs = join(root, GIT_LFS_PATH);

// Remove Old Index
const index = join(lfs, GIT_LFS_INDEX);
rmSync(index, { force: true });

// Handle Existing Compressed Files
const uncompressed = new Tracker('Uncompressed');
const files: string[] = getObjects(lfs);
const newFiles: string[] = [];
for (const file of files) {
    if (file.endsWith(GIT_LFS_COMPRESSED_OBJECT_EXTENSION)) {
        const normal = file.slice(0, -GIT_LFS_COMPRESSED_OBJECT_EXTENSION.length);
        if (!files.includes(normal)) {
            // Recreate Uncompressed File
            execTool(file, normal, ['-d']);
            newFiles.push(normal);
            uncompressed.track();
        }
        // Remove Old Compressed File
        rmSync(file);
    } else {
        newFiles.push(file);
    }
}
uncompressed.end();

// List Objects
const found = new Tracker('Found');
const objects: GitLfsIndex = [];
for (const file of newFiles) {
    // Store Object Name + Size
    const name = basename(file);
    objects.push([name, statSync(file).size]);
    found.track();
}
objects.sort((a, b) => a[0].localeCompare(b[0]));
writeFileSync(index, JSON.stringify(objects));
found.end();

// Compress Data
const compressed = new Tracker('Compressed');
const toDelete: string[] = [];
for (const [object] of objects) {
    const file = join(lfs, createLfsPath(object));
    const out = file + GIT_LFS_COMPRESSED_OBJECT_EXTENSION;
    if (!dontCompress) {
        execTool(file, out, []);
        compressed.track();
        if (deleteUncompressed) {
            toDelete.push(file);
        }
    }
}
compressed.end();

// Delete Files
const deleted = new Tracker('Deleted');
for (const file of toDelete) {
    rmSync(file);
    deleted.track();
}
deleted.end();
