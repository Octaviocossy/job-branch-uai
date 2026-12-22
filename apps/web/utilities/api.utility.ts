import type { AxiosError, AxiosResponse, ResponseType } from "axios";
import { axios } from "@/config";
import { ApiError, EResult, type TResult } from "@/models";

const apiRequest = async <R>(
  method: "get" | "post" | "put" | "patch" | "delete",
  url: string,
  data?: unknown,
  params?: object,
  signal?: AbortSignal,
  responseType?: ResponseType,
): Promise<TResult<R>> => {
  try {
    let response: AxiosResponse<R>;

    if (method === "get" || method === "delete") {
      response = await axios[method]<R>(url, { params, signal, ...(responseType && { responseType }) });
    } else {
      response = await axios[method]<R>(url, data, { params, signal });
    }

    return {
      type: EResult.SUCCESS,
      value: response.data,
      status: response.status,
    };
  } catch (_error) {
    const axiosError = _error as AxiosError;
    const apiError = new ApiError(axiosError);

    return {
      type: EResult.ERROR,
      value: apiError,
      status: apiError.statusCode,
    };
  }
};

export const api = {
  get: async <R>(url: string, params?: object, signal?: AbortSignal): Promise<TResult<R>> => {
    return apiRequest<R>("get", url, undefined, params, signal);
  },

  /** For an endpoint that answers with a file instead of JSON. */
  getBlob: async (url: string, signal?: AbortSignal): Promise<TResult<Blob>> => {
    return apiRequest<Blob>("get", url, undefined, undefined, signal, "blob");
  },

  post: async <T, R>(url: string, data: T, params?: object, signal?: AbortSignal): Promise<TResult<R>> => {
    return apiRequest<R>("post", url, data, params, signal);
  },

  put: async <T, R>(url: string, data: T, params?: object, signal?: AbortSignal): Promise<TResult<R>> => {
    return apiRequest<R>("put", url, data, params, signal);
  },

  patch: async <T, R>(url: string, data: T, params?: object, signal?: AbortSignal): Promise<TResult<R>> => {
    return apiRequest<R>("patch", url, data, params, signal);
  },

  delete: async <R>(url: string, params?: object, signal?: AbortSignal): Promise<TResult<R>> => {
    return apiRequest<R>("delete", url, undefined, params, signal);
  },
};
