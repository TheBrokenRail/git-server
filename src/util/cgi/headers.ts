import { STATUS_ERROR, STATUS_SUCCESS } from '../constants.js';
import { createPromise, register } from './events.js';

// Constants
const HEADER_DELIMITER = ':';
const HEADER_SEPARATORS = ['\r\n', '\n'];
const HEADER_ENDS = HEADER_SEPARATORS.map(separator => separator.repeat(2));
const STATUS_HEADER = 'status';

// Return Type
type Headers = {
    statusCode: number;
    headers: Record<string, string>;
    firstBodyChunk: Buffer;
};

// Read CGI Headers
export const readHeaders = (stdout: NodeJS.ReadableStream, signal: AbortSignal) =>
    createPromise<Headers>(signal, (resolve, reject, addCleanup) => {
        // Read Data
        let data = Buffer.alloc(0);
        const onData = (chunk: Buffer) => {
            data = Buffer.concat([data, chunk]);
            const end = HEADER_ENDS.find(end => data.includes(end));
            if (end === undefined) {
                // Not Done Reading Headers
                return;
            }

            // Split Buffer Into Headers + Start Of Body
            const index = data.indexOf(end);
            const headerText = data.subarray(0, index).toString();
            const firstBodyChunk = data.subarray(index + end.length);

            // Gather Headers
            const seperator = HEADER_SEPARATORS[HEADER_ENDS.indexOf(end)]!;
            let statusCode = STATUS_SUCCESS;
            const headers: Record<string, string> = {};
            for (const line of headerText.split(seperator)) {
                const colon = line.indexOf(HEADER_DELIMITER);
                if (colon === -1) {
                    continue;
                }
                const key = line.slice(0, colon).trim().toLowerCase();
                const value = line.slice(colon + 1).trim();
                if (key === STATUS_HEADER) {
                    const statusText = (value.split(' ')[0] ?? '').trim();
                    const status = parseInt(statusText, 10);
                    statusCode = !isNaN(status) ? status : STATUS_ERROR;
                } else {
                    headers[key] = value;
                }
            }

            // Return
            stdout.pause();
            resolve({
                statusCode,
                headers,
                firstBodyChunk
            });
        };

        // Add Event Handlers
        register(addCleanup, stdout, 'data', onData);
        register(addCleanup, stdout, 'error', reject);
        const onEnd = () => reject(new Error('Process Output Closed With Incomplete Headers'));
        for (const event of ['end', 'close']) {
            register(addCleanup, stdout, event, onEnd);
        }
    });