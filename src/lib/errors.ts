/** An error whose message is safe and useful to show to the person using the app. */
export class AppError extends Error {}
export const notAllowed = () => new AppError("You can't do that with this account.");
