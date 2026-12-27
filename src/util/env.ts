import { ROOT } from './constants.js';

// Base Environment
export const BASE_ENV = {
    GIT_PROJECT_ROOT: ROOT
};

// Git Environment
const GIT_CONFIG = Object.entries({
    'http.receivepack': 'false',
    'safe.directory': `${ROOT}/*`
});
export const GIT_ENV = {
    ...BASE_ENV,
    GIT_HTTP_EXPORT_ALL: '1',
    GIT_CONFIG_COUNT: String(GIT_CONFIG.length),
    ...GIT_CONFIG.reduce<Record<string, string>>((obj, entry, i) => {
        obj[`GIT_CONFIG_KEY_${i}`] = entry[0];
        obj[`GIT_CONFIG_VALUE_${i}`] = entry[1];
        return obj;
    }, {})
};