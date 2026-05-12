export class FatalScanError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FatalScanError';
  }
}
