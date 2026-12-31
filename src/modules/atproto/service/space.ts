export interface SpaceSession {
  did: string
  fetchHandler: (path: `/${string}`, init?: RequestInit) => Promise<Response>
}

export class SpaceError extends Error {
  constructor(
    readonly status: number,
    readonly error: string | undefined,
    message: string
  ) {
    super(message)
  }
}

/** Whether a granted OAuth scope lets the app read and write the given space type. */
export const hasSpaceScope = (scope: string, spaceType: string): boolean =>
  scope
    .split(" ")
    .some(
      (value) =>
        value === `space:${spaceType}` ||
        value.startsWith(`space:${spaceType}?`)
    )

export const call = async (
  session: SpaceSession,
  method: string,
  init?: { query?: Record<string, string>; body?: unknown }
): Promise<unknown> => {
  const params = new URLSearchParams(init?.query)
  const path: `/${string}` = `/xrpc/${method}${params.size ? `?${params}` : ""}`
  const response = await session.fetchHandler(
    path,
    init?.body === undefined
      ? { method: "GET" }
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(init.body)
        }
  )
  const json = (await response.json().catch(() => ({}))) as {
    error?: string
    message?: string
  }
  if (!response.ok) {
    throw new SpaceError(
      response.status,
      json.error,
      json.message ?? json.error ?? `HTTP ${response.status}`
    )
  }
  return json
}

export const isSpaceNotFound = (e: unknown) =>
  e instanceof SpaceError && e.error === "SpaceNotFound"

/** Creates the reader's personal space at `skey`; one that already exists is fine. */
export const createPersonalSpace = async (
  session: SpaceSession,
  spaceType: string,
  skey: string
) => {
  try {
    await call(session, "com.atproto.space.createSpace", {
      body: {
        spaceType,
        skey,
        policy: { $type: "com.atproto.personalspace.policy" }
      }
    })
  } catch (e) {
    if (e instanceof SpaceError && e.error === "SpaceAlreadyExists") return
    throw e
  }
}
