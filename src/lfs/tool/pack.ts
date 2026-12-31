import * as fs from 'node:fs';
import * as path from 'node:path';

import {
    createLfsPath,
    GIT_LFS_COMPRESSED_OBJECT_EXTENSION,
    GIT_LFS_INDEX,
    type GitLfsIndex
} from '../common.js';
import { GIT_LFS_PATH } from '../../config/tools.js';
import { execTool, getObjects, Tracker } from './util.js';

// Flags
const isSet = (name: string) => process.argv.includes(`--${name}`);
const deleteUncompressed = isSet('rm');
const dontCompress = isSet('no-compress');

// Get Specified Repository
const root = process.argv[2];
if (root === undefined) {
    throw new Error('Missing Repository');
}
const lfs = path.join(root, GIT_LFS_PATH);

// Remove Old Index
const index = path.join(lfs, GIT_LFS_INDEX);
fs.rmSync(index, { force: true });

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
        fs.rmSync(file);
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
    const name = path.basename(file);
    objects.push([name, fs.statSync(file).size]);
    found.track();
}
objects.sort((a, b) => a[0].localeCompare(b[0]));
fs.writeFileSync(index, JSON.stringify(objects));
found.end();

// Compress Data
const compressed = new Tracker('Compressed');
const toDelete: string[] = [];
for (const [object] of objects) {
    const file = path.join(lfs, createLfsPath(object));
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
    fs.rmSync(file);
    deleted.track();
}
deleted.end();
