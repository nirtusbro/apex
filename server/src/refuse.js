// What the server says no with. Anything else that is thrown counts as a fault of its own.
export class Refusal extends Error { constructor(status, message) { super(message); this.status = status; } }
export const refuse = (status, message) => { throw new Refusal(status, message); };
