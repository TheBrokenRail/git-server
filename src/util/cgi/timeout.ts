import { createPromise } from './events.js';

// Constants
const TIMEOUT = 5000;

// Timeout
export const timeout = async (shouldError: boolean, signal: AbortSignal) => {
    return createPromise<void>(signal, (resolve, reject, addCleanup) => {
        const timer = setTimeout(() => {
            if (shouldError) {
                reject(new Error('Timeout Exceeded'));
            } else {
                resolve();
            }
        }, TIMEOUT);
        addCleanup(() => clearTimeout(timer));
    });
};