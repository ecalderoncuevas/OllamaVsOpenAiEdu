import type { ErrorCode, Stage } from "@/lib/debate"

const STATUS: Record<ErrorCode, number> = {
  invalid_request: 400,
  not_configured: 503,
  unavailable: 503,
  timeout: 504,
  unauthorized: 502,
  rate_limited: 503,
  model_unavailable: 502,
  provider_error: 502,
  invalid_response: 502,
  internal_error: 500,
}

// Error controlado: dice qué parte ha fallado. Su mensaje se puede mostrar
// porque nunca incluye claves ni el error original del proveedor.
export class DebateError extends Error {
  readonly status: number

  constructor(
    readonly stage: Stage,
    readonly code: ErrorCode,
    message: string
  ) {
    super(message)
    this.name = "DebateError"
    this.status = STATUS[code]
  }
}
