// Logger
export class Tracker {
    // Properties
    readonly label: string;
    value: number;

    // Constructor
    constructor(label: string) {
        this.label = label;
        this.value = 0;
        this.#log();
    }

    // Methods
    #log() {
        process.stdout.cursorTo(0);
        process.stdout.write(`${this.label} ${this.value} Objects`);
    }
    end() {
        process.stdout.write('\n');
    }
    track() {
        this.value++;
        this.#log();
    }
}