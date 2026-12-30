import fs from 'node:fs';
import path from 'node:path';

import { GIT_LFS_OBJECT_COMPRESSION_DISK } from '../common.js';
import { execFileSync } from 'node:child_process';

// Logger
export class Tracker {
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

// Read Directory
const readdir = (dir: string) =>
    fs.readdirSync(dir)
        .map(entry => path.join(dir, entry));
export const getObjects = (dir: string) => {
    const out: string[] = [];
    for (const a of readdir(dir)) {
        for (const b of readdir(a)) {
            for (const c of readdir(b)) {
                if (fs.statSync(c).isFile()) {
                    out.push(c);
                }
            }
        }
    }
    return out;
};

// Execute Compression Tool
export const execTool = (input: string, output: string, args: string[]) => {
    if (fs.existsSync(output)) {
        throw new Error(`Output Already Exists: ${output}`);
    }
    const cmd = [GIT_LFS_OBJECT_COMPRESSION_DISK, '-q', ...args, '-o', output, input] as const;
    execFileSync(cmd[0], cmd.slice(1), { stdio: 'inherit' });
    if (!fs.existsSync(output)) {
        throw new Error(`Output Not Created: ${output}`);
    }
};