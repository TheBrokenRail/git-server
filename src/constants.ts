import * as path from 'node:path';

// Constants
export const PROTOCOL = 'http://';
export const HOST = 'localhost';
export const PORT = 1234;
export const makeUrl = (url: string | undefined) => new URL(url ?? '/', `${PROTOCOL}${HOST}:${PORT}`);
export const ROOT = '/data';

// Tools
const CGIT = 'cgit';
export const CGIT_ROOT = path.sep + path.join('usr', 'share', 'webapps', CGIT);
export const CGIT_ASSETS = [
    `${CGIT}.js`,
    `${CGIT}.css`,
    `${CGIT}.png`
];
export const CGIT_BINARY = path.join(CGIT_ROOT, `${CGIT}.cgi`);
export const GIT_BACKEND_BINARY = path.sep + path.join('usr', 'libexec', 'git-core', 'git-http-backend');
export const GIT_OPERATIONS = [
    '/info/refs',
    '/git-upload-pack'
];