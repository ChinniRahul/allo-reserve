export type ApiErrorBody = {
  error?: {
    code: string;
    message: string;
  };
};

export class ClientApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const body = (await response.json()) as T & ApiErrorBody;

  if (!response.ok) {
    throw new ClientApiError(
      response.status,
      body.error?.code ?? "request_failed",
      body.error?.message ?? "Request failed.",
    );
  }

  return body;
}

export function formatCurrency(cents: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(cents / 100);
}
