import { getAuthor } from "@/modules/atproto/getAuthor"
import { fromShortDid } from "@/modules/atproto/shortDid"

/**
 * A handle, as in `/pub/apoena.dev`: a domain name, which a short DID never is
 * (`4m3k…` has no dot, `web:example.com` has a colon).
 */
export const isHandle = (param: string): boolean =>
  !param.includes(":") && /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(param)

/**
 * The DID behind a `/pub/:shortDid` segment, which may also be a handle. Null
 * when the handle resolves to nobody.
 */
export const resolvePubDid = async (param: string): Promise<string | null> => {
  if (!isHandle(param)) return fromShortDid(param)
  const author = await getAuthor(param.toLowerCase())
  return author?.did ?? null
}
