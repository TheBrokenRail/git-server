import * as path from 'node:path';

// Constants
export const PROTOCOL = 'http://';
export const PORT = 1234;
export const HOST = process.env['HOST'] ?? `localhost:${PORT}`;
export const makeUrl = (url: string | undefined) => new URL(url ?? '/', `${PROTOCOL}${HOST}`);
export const ROOT = '/data';

// HTTP
export const STATUS_SUCCESS = 200;
export const STATUS_ERROR = 500;

// Tools
const CGIT = 'cgit';
export const CGIT_ROOT = path.sep + CGIT;
export const CGIT_ASSETS = [
    `${CGIT}.js`,
    `${CGIT}.css`,
    `${CGIT}.png`,
    'favicon.ico',
    'robots.txt'
];
export const CGIT_BINARY = path.join(CGIT_ROOT, `${CGIT}.cgi`);
export const GIT_BACKEND_BINARY = path.sep + path.join('usr', 'libexec', 'git-core', 'git-http-backend');
export const GIT_OPERATIONS = [
    '/info/refs',
    '/git-upload-pack'
];
export const GIT_LFS_OPERATION = '/info/lfs/objects/';