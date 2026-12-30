import type { EventEmitter } from 'node:events';

// Types
type Resolve<T> = (value: T) => void;
type Reject = (e: Error) => void;
type Listener = (...args: any[]) => void;
type Cleanup = () => void;
type AddCleanup = (func: Cleanup) => void;
type Executor<T> = (resolve: Resolve<T>, reject: Reject, addCleanup: AddCleanup) => void;

// Setup Abort Handling
const setupAbort = (signal: AbortSignal, reject: Reject, addCleanup: AddCleanup) => {
    const onAbort = () => reject(new Error('Request Aborted'));
    if (signal.aborted) {
        onAbort();
        return;
    }
    const abortEvent = 'abort';
    signal.addEventListener(abortEvent, onAbort);
    addCleanup(() => signal.removeEventListener(abortEvent, onAbort));
};

// Create Promise With Easy Event Registration
export const createPromise = <T>(signal: AbortSignal | null, executor: Executor<T>) =>
    new Promise<T>((originalResolve, originalReject) => {
        // Track Cleanup Functions
        const cleanups: Cleanup[] = [];
        const runCleanup = () => {
            for (const cleanup of cleanups) {
                cleanup();
            }
            cleanups.length = 0;
        };
        const addCleanup: AddCleanup = func => {
            cleanups.push(func);
        };

        // Create New Resolve/Reject
        const resolve: Resolve<T> = value => {
            runCleanup();
            originalResolve(value);
        };
        const reject: Reject = e => {
            runCleanup();
            originalReject(e);
        };

        // Handle Aborts
        if (signal !== null) {
            setupAbort(signal, reject, addCleanup);
        }

        // Run Executor
        executor(resolve, reject, addCleanup);
    });

// Register Events
export const register = (addCleanup: AddCleanup, obj: EventEmitter, type: string, listener: Listener) => {
    obj.on(type, listener);
    addCleanup(() => obj.off(type, listener));
};