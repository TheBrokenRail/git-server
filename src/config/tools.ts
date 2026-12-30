import path from 'node:path';

// Web Interface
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

// Git Backend
export const GIT_BACKEND_BINARY = path.sep + path.join('usr', 'libexec', 'git-core', 'git-http-backend');
export const GIT_OPERATIONS = [
    '/info/refs',
    '/git-upload-pack'
];
export const GIT_SUFFIX = '.git';

// Git LFS
const GIT_LFS_PATH_SEGMENTS = ['lfs', 'objects'];
export const GIT_LFS_PATH = path.join(...GIT_LFS_PATH_SEGMENTS);
export const GIT_LFS_OPERATION = ['', 'info', ...GIT_LFS_PATH_SEGMENTS, ''].join('/');