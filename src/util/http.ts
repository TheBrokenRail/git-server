// Status Codes
export const STATUS_SUCCESS = 200;
export const STATUS_ERROR = 500;
export const STATUS_NOT_FOUND = 404;
export const STATUS_BAD_REQUEST = 400;
export const STATUS_BAD_RANGE = 416;

// Methods
export const METHOD_GET = 'GET';
export const METHOD_HEAD = 'HEAD';
export const METHOD_GET_LIKE = [METHOD_GET, METHOD_HEAD];
export const METHOD_POST = 'POST';

// Headers
export const HEADER_ENCODING = 'content-encoding';
export const HEADER_ALLOWED_ENCODINGS = 'accept-encoding';
export const HEADER_RANGE = 'range';
export const parseAllowedEncodings = (value: string) =>
    value.split(',')
        .map(str => str.trim()
            .toLowerCase()
            .split(';')[0]!)
        .filter(str => str.length > 0);
export const HEADER_TYPE = 'content-type';
export const HEADER_LENGTH = 'content-length';
export const HEADER_GIT_PROTOCOL = 'git-protocol';