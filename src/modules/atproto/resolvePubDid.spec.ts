import { describe, expect, it, vi } from "vitest"

vi.mock("@/modules/atproto/getAuthor", () => ({
  getAuthor: vi.fn(async (identifier: string) =>
    identifier === "apoena.dev"
      ? {
          did: "did:plc:4m3kouplb7s7xozjd3whinvl",
          handle: "apoena.dev",
          pds: "https://x"
        }
      : null
  )
}))

import { isHandle, resolvePubDid } from "./resolvePubDid"

describe("resolvePubDid", () => {
  it("tells a handle from a short DID", () => {
    expect(isHandle("apoena.dev")).toBe(true)
    expect(isHandle("julien.bsky.social")).toBe(true)
    expect(isHandle("4m3kouplb7s7xozjd3whinvl")).toBe(false)
    expect(isHandle("web:example.com")).toBe(false)
    expect(isHandle("did:plc:abc")).toBe(false)
  })

  it("keeps a short DID as it is", async () => {
    expect(await resolvePubDid("4m3kouplb7s7xozjd3whinvl")).toBe(
      "did:plc:4m3kouplb7s7xozjd3whinvl"
    )
    expect(await resolvePubDid("web:example.com")).toBe("did:web:example.com")
  })

  it("resolves a handle, case-insensitively, and null for nobody", async () => {
    expect(await resolvePubDid("Apoena.dev")).toBe(
      "did:plc:4m3kouplb7s7xozjd3whinvl"
    )
    expect(await resolvePubDid("nobody.example")).toBeNull()
  })
})
