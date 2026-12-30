import * as fs from 'node:fs';
import * as path from 'node:path';
import { execFileSync } from 'node:child_process';

import {
    createLfsPath,
    GIT_LFS_COMPRESSED_OBJECT_EXTENSION,
    GIT_LFS_INDEX,
    GIT_LFS_OBJECT_COMPRESSION, type GitLfsIndex
} from './util.js';
import { GIT_LFS_PATH } from '../config/tools.js';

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

// Logger
class Tracker {
    // Properties
    readonly label: string;
    value: number;
    // Constructor
    constructor(label: string) {
        this.label = label;
        this.value = 0;
        this.#log();
    }
    // Methods
    #log() {
        process.stdout.cursorTo(0);
        process.stdout.write(`${this.label} ${this.value} Objects`);
    }
    end() {
        process.stdout.write('\n');
    }
    track() {
        this.value++;
        this.#log();
    }
}

// List Objects
const found = new Tracker('Found');
const readdir = (dir: string) =>
    fs.readdirSync(dir)
        .map(entry => path.join(dir, entry));
const objects: GitLfsIndex = [];
for (const a of readdir(lfs)) {
    for (const b of readdir(a)) {
        for (const c of readdir(b)) {
            const name = path.basename(c);
            if (name.endsWith(GIT_LFS_COMPRESSED_OBJECT_EXTENSION)) {
                // Remove Old Compressed File
                fs.rmSync(c);
            } else {
                // Store Object Name + Size
                objects.push([name, fs.statSync(c).size]);
                found.track();
            }
        }
    }
}
fs.writeFileSync(index, JSON.stringify(objects));
found.end();

// Compress Data
const compressed = new Tracker('Compressed');
const toDelete: string[] = [];
for (const [object] of objects) {
    const file = path.join(lfs, createLfsPath(object));
    const out = file + GIT_LFS_COMPRESSED_OBJECT_EXTENSION;
    if (fs.existsSync(out)) {
        throw new Error(`Compressed Object Already Exists: ${object}`);
    }
    const args = [GIT_LFS_OBJECT_COMPRESSION, '-q', '-o', out, file] as const;
    if (!dontCompress) {
        execFileSync(args[0], args.slice(1), { stdio: 'inherit' });
        if (fs.existsSync(out)) {
            compressed.track();
            if (deleteUncompressed) {
                toDelete.push(file);
            }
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