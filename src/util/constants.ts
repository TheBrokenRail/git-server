import * as path from 'node:path';

// Constants
export const PORT = 1234;
export const BASE_URL = process.env['BASE_URL'] ?? `http://localhost:${PORT}`;
export const makeUrl = (url: string | undefined) => new URL(url ?? '/', BASE_URL);
export const ROOT = '/data';

// HTTP
export const STATUS_SUCCESS = 200;
export const STATUS_ERROR = 500;
export const STATUS_NOT_FOUND = 404;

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