import { existsSync, readdirSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

import { GIT_LFS_OBJECT_COMPRESSION_DISK } from '../common.js';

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
const readdir = (dir: string) => readdirSync(dir).map(entry => join(dir, entry));
export const getObjects = (dir: string) => {
    const out: string[] = [];
    for (const a of readdir(dir)) {
        for (const b of readdir(a)) {
            for (const c of readdir(b)) {
                if (statSync(c).isFile()) {
                    out.push(c);
                }
            }
        }
    }
    return out;
};

// Execute Compression Tool
export const execTool = (input: string, output: string, args: string[]) => {
    if (existsSync(output)) {
        throw new Error(`Output Already Exists: ${output}`);
    }
    const cmd = [GIT_LFS_OBJECT_COMPRESSION_DISK, '-q', ...args, '-o', output, input] as const;
    execFileSync(cmd[0], cmd.slice(1), { stdio: 'inherit' });
    if (!existsSync(output)) {
        throw new Error(`Output Not Created: ${output}`);
    }
};
