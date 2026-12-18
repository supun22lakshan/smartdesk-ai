import { z } from "zod";

export type ApiErrorResponse = {
  status: number;
  message: string;
  logMessage?: string;
};

export function getApiErrorResponse(error: unknown): ApiErrorResponse {
  if (error instanceof z.ZodError) {
    return { status: 400, message: "Invalid request data." };
  }

  if (
    error instanceof SyntaxError ||
    (typeof error === "object" && error !== null &&
      "type" in error && error.type === "entity.parse.failed")
  ) {
    return { status: 400, message: "Malformed JSON request." };
  }

  if (
    typeof error === "object" && error !== null &&
    "status" in error && typeof error.status === "number" &&
    error.status >= 400 && error.status <= 599
  ) {
    const message = "message" in error && typeof error.message === "string"
      ? error.message
      : "Request failed.";
    return { status: error.status, message };
  }

  return {
    status: 500,
    message: "Unexpected server error. Please try again.",
    logMessage: error instanceof Error ? error.message : "Unknown request error",
  };
}
