// Status Codes
export const STATUS_SUCCESS = 200;
export const STATUS_ERROR = 500;
export const STATUS_NOT_FOUND = 404;
export const STATUS_BAD_REQUEST = 400;

// Headers
export const HEADER_ENCODING = 'content-encoding';
export const HEADER_TYPE = 'content-type';
export const HEADER_ALLOWED_ENCODINGS = 'accept-encoding';
export const parseAllowedEncodings = (value: string) =>
    value.split(',')
        .map(str => str.trim()
            .toLowerCase()
            .split(';')[0]!)
        .filter(str => str.length > 0);