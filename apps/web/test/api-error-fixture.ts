import type { AxiosError } from "axios";
import { ApiError, EResult, type TResult } from "@/models";

/** What a service returns when the API refuses a request with this status and body. */
export function errorResult<T>(status: number, data: object): TResult<T> {
  const error = new ApiError({ isAxiosError: true, message: "boom", config: {}, response: { status, data } } as unknown as AxiosError);

  return { type: EResult.ERROR, value: error, status };
}

export function okResult<T>(value: T): TResult<T> {
  return { type: EResult.SUCCESS, value, status: 200 };
}
