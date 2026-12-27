import type { ServerResponse } from 'node:http';
import * as fs from 'node:fs';

import { STATUS_ERROR, STATUS_NOT_FOUND } from './constants.js';

// Send Static File To Client
export const streamStatic = (res: ServerResponse, path: string) => {
    console.log(`Streaming Static File: ${path}`);
    const file = fs.createReadStream(path);
    let open = false;
    file.once('open', () => {
        open = true;
    });
    res.once('close', () => {
        if (!file.destroyed) {
            file.destroy();
        }
    });
    file.on('error', e => {
        console.error('File Error:', e);
        if (!res.headersSent) {
            res.writeHead(open ? STATUS_ERROR : STATUS_NOT_FOUND);
        }
        res.end();
    });
    file.pipe(res);
};