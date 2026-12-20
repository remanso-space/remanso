import { describe, expect, it, vi } from "vitest";

import clientMetadata from "../../../public/client-metadata.json";
import {
  FAVORITE_REPO_COLLECTION,
  FAVORITES_SCOPE,
  favoritesSpaceRef,
  hasFavoritesScope,
  listRemoteFavorites,
  mergeFavorites,
  putRemoteFavorite,
  type RemoteFavorite,
} from "./favoriteSpace";

const did = "did:plc:abcdefghijklmnopqrstuvwx";

const reply = (status: number, body: unknown) =>
  ({
    ok: status < 400,
    status,
    json: async () => body,
  }) as Response;

const favorite = (
  repoId: string,
  updatedAt: string,
  isFavorite = true,
): RemoteFavorite => ({
  repoId,
  name: `repo-${repoId}`,
  isPrivate: false,
  isFavorite,
  updatedAt,
});

describe("favoriteSpace", () => {
  it("asks for the space scope in the hosted client metadata", () => {
    expect(clientMetadata.scope.split(" ")).toContain(FAVORITES_SCOPE);
  });

  it("tells whether a granted scope covers the favorites space", () => {
    expect(hasFavoritesScope("atproto transition:generic")).toBe(false);
    expect(
      hasFavoritesScope(
        `atproto transition:generic space:space.remanso.favorites?authority=${did}&collection=space.remanso.favoriteRepo&manage=create`,
      ),
    ).toBe(true);
    expect(hasFavoritesScope("space:space.remanso.favoritesExtra")).toBe(false);
  });

  it("lists every page of the personal space", async () => {
    const fetchHandler = vi
      .fn()
      .mockResolvedValueOnce(
        reply(200, {
          records: [
            {
              rkey: "1",
              value: {
                name: "notes",
                isFavorite: true,
                updatedAt: "2026-12-01",
              },
            },
          ],
          cursor: "next",
        }),
      )
      .mockResolvedValueOnce(
        reply(200, {
          records: [
            {
              rkey: "2",
              value: {
                name: "old",
                isFavorite: false,
                updatedAt: "2026-12-02",
              },
            },
            { rkey: "3", value: { broken: true } },
          ],
        }),
      )
      .mockResolvedValueOnce(reply(200, { records: [] }));

    const favorites = await listRemoteFavorites({ did, fetchHandler });

    expect(favorites.map((f) => [f.repoId, f.isFavorite])).toEqual([
      ["1", true],
      ["2", false],
    ]);
    const url = new URL(fetchHandler.mock.calls[0][0], "https://pds.test");
    expect(url.pathname).toBe("/xrpc/com.atproto.space.listRecords");
    expect(url.searchParams.get("space")).toBe(favoritesSpaceRef(did));
    expect(url.searchParams.get("repo")).toBe(did);
    expect(url.searchParams.get("collection")).toBe(FAVORITE_REPO_COLLECTION);
    expect(
      new URL(
        fetchHandler.mock.calls[1][0],
        "https://pds.test",
      ).searchParams.get("cursor"),
    ).toBe("next");
  });

  it("round-trips the repo owner, and reads favorites saved without one", async () => {
    const fetchHandler = vi
      .fn()
      .mockResolvedValueOnce(reply(200, { uri: "x", cid: "y" }))
      .mockResolvedValueOnce(
        reply(200, {
          records: [
            {
              rkey: "1",
              value: {
                name: "handbook",
                owner: "acme",
                isFavorite: true,
                updatedAt: "2026-12-01",
              },
            },
            {
              rkey: "2",
              value: {
                name: "notes",
                isFavorite: true,
                updatedAt: "2026-12-02",
              },
            },
          ],
        }),
      );

    await putRemoteFavorite(
      { did, fetchHandler },
      { ...favorite("1", "2026-12-01"), owner: "acme" },
    );
    expect(JSON.parse(fetchHandler.mock.calls[0][1].body).record).toMatchObject(
      { owner: "acme" },
    );

    const [owned, legacy] = await listRemoteFavorites({ did, fetchHandler });
    expect(owned.owner).toBe("acme");
    expect(legacy).not.toHaveProperty("owner");
  });

  it("reads a space never created as no favorites", async () => {
    const fetchHandler = vi.fn(async () =>
      reply(400, { error: "SpaceNotFound" }),
    );
    expect(await listRemoteFavorites({ did, fetchHandler })).toEqual([]);
  });

  it("creates the personal space on the first write", async () => {
    const fetchHandler = vi
      .fn()
      .mockResolvedValueOnce(reply(400, { error: "SpaceNotFound" }))
      .mockResolvedValueOnce(reply(200, { space: favoritesSpaceRef(did) }))
      .mockResolvedValueOnce(reply(200, { uri: "x", cid: "y" }));

    await putRemoteFavorite(
      { did, fetchHandler },
      favorite("42", "2026-12-18"),
    );

    const [put, create, retry] = fetchHandler.mock.calls;
    expect(put[0]).toBe("/xrpc/com.atproto.space.putRecord");
    expect(create[0]).toBe("/xrpc/com.atproto.space.createSpace");
    expect(JSON.parse(create[1].body)).toEqual({
      spaceType: "space.remanso.favorites",
      skey: "self",
      policy: { $type: "com.atproto.personalspace.policy" },
    });
    expect(JSON.parse(retry[1].body)).toMatchObject({
      space: favoritesSpaceRef(did),
      repo: did,
      collection: FAVORITE_REPO_COLLECTION,
      rkey: "42",
      record: { $type: FAVORITE_REPO_COLLECTION, isFavorite: true },
    });
  });

  it("surfaces a refused write", async () => {
    const fetchHandler = vi.fn(async () =>
      reply(403, { error: "InsufficientScope", message: "Missing scope" }),
    );
    await expect(
      putRemoteFavorite({ did, fetchHandler }, favorite("42", "2026-12-18")),
    ).rejects.toThrow("Missing scope");
  });

  it("keeps the latest answer per repo", () => {
    const { toLocal, toRemote } = mergeFavorites(
      [
        favorite("1", "2026-12-10"),
        favorite("2", "2026-12-01"),
        favorite("3", ""),
        favorite("4", ""),
      ],
      [
        favorite("1", "2026-12-05", false),
        favorite("2", "2026-12-08", false),
        favorite("3", "2026-11-01", false),
        favorite("5", "2026-12-02"),
      ],
    );

    expect(toRemote.map((f) => f.repoId)).toEqual(["1", "4"]);
    expect(toLocal.map((f) => [f.repoId, f.isFavorite])).toEqual([
      ["2", false],
      ["3", false],
      ["5", true],
    ]);
  });
});
