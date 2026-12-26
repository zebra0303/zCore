// Cross-bundle/cross-realm symbol brand so ApiError checks survive duplicate module instances
const API_ERROR_BRAND = Symbol.for("@zebra/core/ApiError");

/**
 * Represents an error from an HTTP API response.
 * Used on the client side to carry status code and response details.
 */
export class ApiError extends Error {
  public readonly [API_ERROR_BRAND] = true;
  public readonly status: number;
  public readonly details?: unknown;

  constructor(message: string, status: number, details?: unknown, options?: ErrorOptions) {
    super(message, options);
    // Ensure instanceof checks remain intact across transpilation targets
    Object.setPrototypeOf(this, new.target.prototype);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }

  /**
   * Cross-bundle safe type guard for ApiError instances.
   */
  static isApiError(error: unknown): error is ApiError {
    if (error instanceof ApiError) return true;
    return (
      typeof error === "object" &&
      error !== null &&
      API_ERROR_BRAND in error &&
      typeof (error as { status?: unknown }).status === "number"
    );
  }
}
