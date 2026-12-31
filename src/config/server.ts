// Host/Port
export const PORT = 1234;
export const BASE_URL = process.env['BASE_URL'] ?? `http://localhost:${PORT}`;
export const makeUrl = (url: string | undefined) => new URL(url ?? '/', BASE_URL);

// Git Repository Root
export const ROOT = '/data';
