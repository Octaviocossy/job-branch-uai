import type { AxiosError } from "axios";
import { describe, expect, it } from "vitest";
import { ApiError, EApiErrorType } from "@/models";

function axiosErr(partial: Partial<AxiosError>): AxiosError {
  return { isAxiosError: true, message: "boom", config: {}, ...partial } as unknown as AxiosError;
}

describe("ApiError", () => {
  describe("determineErrorType", () => {
    it("maps ERR_CANCELED to CANCELLED_ERROR", () => {
      const error = new ApiError(axiosErr({ code: "ERR_CANCELED" }));

      expect(error.type).toBe(EApiErrorType.CANCELLED_ERROR);
    });

    it("maps ECONNABORTED to TIMEOUT_ERROR", () => {
      const error = new ApiError(axiosErr({ code: "ECONNABORTED" }));

      expect(error.type).toBe(EApiErrorType.TIMEOUT_ERROR);
    });

    it("maps ETIMEDOUT to TIMEOUT_ERROR", () => {
      const error = new ApiError(axiosErr({ code: "ETIMEDOUT" }));

      expect(error.type).toBe(EApiErrorType.TIMEOUT_ERROR);
    });

    it("maps a missing response to NETWORK_ERROR", () => {
      const error = new ApiError(axiosErr({}));

      expect(error.type).toBe(EApiErrorType.NETWORK_ERROR);
    });

    it.each([400, 422])("maps status %d to VALIDATION_ERROR", (status) => {
      const error = new ApiError(axiosErr({ response: { status } as never }));

      expect(error.type).toBe(EApiErrorType.VALIDATION_ERROR);
    });

    it.each([401, 403, 404])("maps status %d to CLIENT_ERROR", (status) => {
      const error = new ApiError(axiosErr({ response: { status } as never }));

      expect(error.type).toBe(EApiErrorType.CLIENT_ERROR);
    });

    it.each([500, 503])("maps status %d to SERVER_ERROR", (status) => {
      const error = new ApiError(axiosErr({ response: { status } as never }));

      expect(error.type).toBe(EApiErrorType.SERVER_ERROR);
    });

    it("maps an unusual status to UNKNOWN_ERROR", () => {
      const error = new ApiError(axiosErr({ response: { status: 302 } as never }));

      expect(error.type).toBe(EApiErrorType.UNKNOWN_ERROR);
    });
  });

  describe("getUserMessage", () => {
    it("returns the network message", () => {
      const error = new ApiError(axiosErr({}));

      expect(error.getUserMessage()).toBe("No pudimos conectarnos. Revisá tu conexión a internet.");
    });

    it("returns the timeout message", () => {
      const error = new ApiError(axiosErr({ code: "ECONNABORTED" }));

      expect(error.getUserMessage()).toBe("La solicitud tardó demasiado. Volvé a intentarlo.");
    });

    it("returns the validation message", () => {
      const error = new ApiError(axiosErr({ response: { status: 400 } as never }));

      expect(error.getUserMessage()).toBe("Hay datos que no son válidos. Revisalos.");
    });

    it("returns the unauthorized message for a 401 client error", () => {
      const error = new ApiError(axiosErr({ response: { status: 401 } as never }));

      expect(error.getUserMessage()).toBe("No autorizado. Iniciá sesión.");
    });

    it("returns the access-denied message for a 403 client error", () => {
      const error = new ApiError(axiosErr({ response: { status: 403 } as never }));

      expect(error.getUserMessage()).toBe("No tenés permiso para hacer esto.");
    });

    it("returns the not-found message for a 404 client error", () => {
      const error = new ApiError(axiosErr({ response: { status: 404 } as never }));

      expect(error.getUserMessage()).toBe("No encontramos lo que buscabas.");
    });

    it("falls back to a generic message for other client errors", () => {
      const error = new ApiError(axiosErr({ response: { status: 405 } as never }));

      expect(error.getUserMessage()).toBe("La solicitud no es válida.");
    });

    it("returns the server message", () => {
      const error = new ApiError(axiosErr({ response: { status: 500 } as never }));

      expect(error.getUserMessage()).toBe("Error del servidor. Volvé a intentarlo más tarde.");
    });

    it("returns the cancelled message", () => {
      const error = new ApiError(axiosErr({ code: "ERR_CANCELED" }));

      expect(error.getUserMessage()).toBe("La solicitud se canceló.");
    });

    it("returns the unknown message", () => {
      const error = new ApiError(axiosErr({ response: { status: 302 } as never }));

      expect(error.getUserMessage()).toBe("Ocurrió un error inesperado.");
    });
  });

  describe("isRetryable", () => {
    it.each([
      { label: "NETWORK_ERROR", source: axiosErr({}), expected: true },
      { label: "TIMEOUT_ERROR", source: axiosErr({ code: "ETIMEDOUT" }), expected: true },
      { label: "SERVER_ERROR", source: axiosErr({ response: { status: 500 } as never }), expected: true },
      { label: "CLIENT_ERROR", source: axiosErr({ response: { status: 404 } as never }), expected: false },
      { label: "VALIDATION_ERROR", source: axiosErr({ response: { status: 422 } as never }), expected: false },
      { label: "CANCELLED_ERROR", source: axiosErr({ code: "ERR_CANCELED" }), expected: false },
    ])("returns $expected for $label", ({ source, expected }) => {
      expect(new ApiError(source).isRetryable()).toBe(expected);
    });
  });

  describe("isClientError", () => {
    it("is true for CLIENT_ERROR", () => {
      const error = new ApiError(axiosErr({ response: { status: 404 } as never }));

      expect(error.isClientError()).toBe(true);
    });

    it("is true for VALIDATION_ERROR", () => {
      const error = new ApiError(axiosErr({ response: { status: 422 } as never }));

      expect(error.isClientError()).toBe(true);
    });

    it("is false for SERVER_ERROR", () => {
      const error = new ApiError(axiosErr({ response: { status: 500 } as never }));

      expect(error.isClientError()).toBe(false);
    });
  });

  describe("statusCode and context", () => {
    it("reflects the response status", () => {
      const error = new ApiError(axiosErr({ response: { status: 404 } as never }));

      expect(error.statusCode).toBe(404);
    });

    it("is undefined when there is no response", () => {
      const error = new ApiError(axiosErr({}));

      expect(error.statusCode).toBeUndefined();
    });

    it("upper-cases the method from config", () => {
      const error = new ApiError(axiosErr({ config: { method: "post" } as never }));

      expect(error.context.method).toBe("POST");
    });

    it("shows the message of a broken business rule, and exposes its code and data", () => {
      const error = new ApiError(axiosErr({ response: { status: 409, data: { codigo: "LIMITE_ALCANZADO", message: "Alcanzaste el máximo", maximo: 5 } } as never }));

      expect(error.getUserMessage()).toBe("Alcanzaste el máximo");
      expect(error.codigo).toBe("LIMITE_ALCANZADO");
      expect(error.detalle.maximo).toBe(5);
    });

    it("keeps the generic message when the body names no rule", () => {
      const error = new ApiError(axiosErr({ response: { status: 409, data: { message: "internal detail" } } as never }));

      expect(error.codigo).toBeUndefined();
      expect(error.getUserMessage()).toBe("La solicitud no es válida.");
    });

    it("defaults retryCount to 0", () => {
      const error = new ApiError(axiosErr({}));

      expect(error.context.retryCount).toBe(0);
    });
  });
});
