import * as http from 'node:http';
import * as fs from 'node:fs';
import * as path from 'node:path';

import {
    CGIT_ASSETS,
    CGIT_BINARY,
    CGIT_ROOT,
    GIT_BACKEND_BINARY, GIT_LFS_OPERATION,
    GIT_OPERATIONS,
    HOST,
    makeUrl,
    PORT, PROTOCOL
} from './constants.js';
import { runCgi } from './cgi.js';
import { BASE_ENV, GIT_ENV } from './env.js';
import { runLfs } from './lfs.js';

// Create Server
const server = http.createServer((req, res) => {
    // Parse Request URL
    const url = makeUrl(req.url);
    const target = url.pathname.replace(/^[/\\]+/, '');
    console.log(`Request URL: ${target}`);

    // Determine Mode
    if (GIT_OPERATIONS.some(operation => target.endsWith(operation))) {
        // Git HTTP Backend
        runCgi(req, res, GIT_BACKEND_BINARY, GIT_ENV);
    } else if (target.includes(GIT_LFS_OPERATION)) {
        // Git LFS
        runLfs(req, res);
    } else if (CGIT_ASSETS.includes(target)) {
        // cgit Assets
        const file = path.join(CGIT_ROOT, target);
        const stream = fs.createReadStream(file);
        stream.pipe(res);
    } else {
        // cgit
        runCgi(req, res, CGIT_BINARY, BASE_ENV);
    }
});

// Start
server.listen(PORT, () => {
    console.log(`Listening: ${PROTOCOL}${HOST}`);
});