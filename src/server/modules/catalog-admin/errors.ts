/** Expected failures of dashboard editing services, shown to staff as a message. */
export class EditError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EditError";
  }
}
