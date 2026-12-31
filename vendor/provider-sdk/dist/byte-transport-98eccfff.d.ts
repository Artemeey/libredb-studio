import { ResponseHeader, TransportConnectionOptions } from "./transport-core-81b81a24.js";
/**
 * What the signer is given: the method, Host, target, every header the transport sets, before the signer's own, and the
 * body. The runtime also appends `Connection: keep-alive` after these, and on the text transport `Content-Length: 0` on a
 * POST with no payload; neither is in `headers` and neither must be signed. The byte transport states the length of
 * every PUT and POST itself, so there it is in `headers`.
 */
export interface SigningInput {
  /** GET, HEAD, PUT, POST or DELETE on the byte transport, GET, POST or DELETE on the text transport. */
  readonly method: "GET" | "HEAD" | "PUT" | "POST" | "DELETE";
  /** The Host header value the transport sends: the origin's, or the authority's where the connection states one. */
  readonly host: string;
  /**
   * The request-target path, byte for byte as sent. On the byte transport it is the checked target's path, so for SigV4
   * it is the canonical URI unchanged; on the text transport it is the path of the request URL as the URL parser wrote it.
   */
  readonly path: string;
  /**
   * The query without "?", byte for byte as sent, in the caller's order; "" when there is none.
   * It is NOT a SigV4 canonical query: that is the same encoded pairs sorted by encoded name, which the signer builds.
   * The transport never reorders a query.
   */
  readonly query: string;
  /**
   * Every header the transport sets, except the signer's: connection headers, per-request headers, `host` and
   * `accept-encoding`, and `content-type` and `content-length` on a text request with a payload and a byte request with a
   * body, which has no `content-type` where its body states none, a PUT or a POST without one stating
   * its length of 0, with lower-case names.
   * A frozen copy: a signer cannot add to what is sent through it.
   */
  readonly headers: Readonly<Record<string, string>>;
  /**
   * The exact payload text written, a JSON body, a text body or the serialised form; "" for none, and always "" on the
   * byte transport.
   */
  readonly body: string;
  /** The exact bytes a byte transport's PUT or POST writes, read by the signer and never written; absent where there are none. */
  readonly bodyBytes?: Uint8Array;
}
export interface RequestSigner {
  /** The lower-case names `sign` may return, a closed list; "authorization" is the one owned name it may hold. */
  readonly headerNames: readonly string[];
  /**
   * Called once per request, synchronously, when a socket is free and just before the request is written. Each value it
   * returns is visible ASCII or space of at most 8192 bytes, so a session token fits.
   */
  sign(input: SigningInput): Readonly<Record<string, string>>;
}
/** Which response headers a byte transport hands back; checked once when the transport is built. */
export interface ResponseHeaderSelection {
  /** Exact lower-case names, at most 32. */
  readonly names: readonly string[];
  /** Lower-case name prefixes such as "x-amz-meta-", at most 8, each at least 3 characters and ending in "-". */
  readonly prefixes?: readonly string[];
}
/** A method that changes what a server stores, sent only by a transport built with it in `writeMethods`. */
export type ByteWriteMethod = "PUT" | "POST" | "DELETE";
export interface ByteTransportOptions extends TransportConnectionOptions {
  /** The writes this transport may send, checked once when it is built. Absent: none, GET and HEAD alone. */
  readonly writeMethods?: readonly ByteWriteMethod[];
  /** Absent: no response header is returned and `headers` is []. */
  readonly responseHeaders?: ResponseHeaderSelection;
  /** Absent: the request is sent unsigned, with no Authorization header, which the connection headers never carry. */
  readonly signer?: RequestSigner;
}
export interface ByteRequestTarget {
  /** Absolute; only A-Z a-z 0-9 - . _ ~ / and upper-case %XX escapes; never starting with "//". */
  readonly path: string;
  /** name=value pairs of the same characters (no "/"), joined by "&"; "" for none. */
  readonly query: string;
}
/** What a PUT or a POST writes: the bytes as they are sent, and the type they are sent under where one is stated. */
export interface ByteRequestBody {
  /** Copied when the request is made, so the caller may use its buffer again at once. */
  readonly bytes: Uint8Array;
  /**
   * A media type, visible ASCII or space, at most 1024 bytes: `application/xml`. Absent, no Content-Type is sent or
   * signed.
   */
  readonly contentType?: string;
}
export interface ByteRequest {
  /** GET or HEAD, or a write the transport was built with. */
  readonly method: "GET" | "HEAD" | ByteWriteMethod;
  readonly target: ByteRequestTarget;
  /** Names from requestHeaderNames only, values visible ASCII or space, at most 8192 bytes; a Range is one of them. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Of a PUT or a POST alone; absent, it writes no bytes and says so with a content length of 0. */
  readonly body?: ByteRequestBody;
  readonly signal: AbortSignal;
  /**
   * Stops the request as `signal` does, but only until it can be written: while it waits for one of the transport's
   * sockets, for its lookup, its connect and its TLS handshake. From then on it does nothing. `neverSent` is true of
   * the failure. For a request that its server carries out whoever still waits for the answer, as a write is: one that
   * was not sent never is, and what became of one that was is what its answer says.
   */
  readonly signalUntilSent?: AbortSignal;
  readonly maxResponseBytes: number;
  /** Keep at most this many body bytes and report the cut instead of failing; at most maxResponseBytes. */
  readonly truncateAt?: number;
  /**
   * Off when absent: close the connection once this request is answered, so the next one opens a new connection, which
   * costs it the TCP and TLS handshakes. For a request whose server is known to write bytes past the end of its answer,
   * which the next request on the connection would read as its own answer.
   */
  readonly closesConnection?: boolean;
}
export interface ByteResponse {
  readonly status: number;
  /**
   * The content-type header, the first of repeated values as node:http keeps it, cut to 1024 characters; null when
   * absent.
   */
  readonly contentType: string | null;
  /**
   * The content-encoding header, where node:http joins repeated values with ", " (two lines gzip and br read
   * "gzip, br"), cut to 64 characters; null when absent. The body is never decoded.
   */
  readonly contentEncoding: string | null;
  /** The Retry-After header, the first of repeated values, cut to 64 characters; null when absent. */
  readonly retryAfter: string | null;
  /** The selected headers in received order, duplicates kept. */
  readonly headers: readonly ResponseHeader[];
  /** True when a header was dropped or a value cut by the limits of the response-header selection. */
  readonly headersTruncated: boolean;
  readonly bytes: Buffer;
  /** True only when truncateAt stopped the body; a server that ends early is still a "network" failure with truncated. */
  readonly truncated: boolean;
}
export interface ByteTransport {
  request(request: ByteRequest): Promise<ByteResponse>;
  close(): void;
}
/** A response-header selection as checked: exact names and name prefixes, all lower case. */
interface HeaderSelection {
  readonly names: ReadonlySet<string>;
  readonly prefixes: readonly string[];
}
/**
 * The selected headers of an answer, from its raw header list: node:http's joined headers join repeated x-amz-meta-*
 * values and drop repeated etag, content-type and others, where the raw list keeps every name, value and order on both
 * runtimes. Names are lower-cased here; values stay as the runtime decoded them (latin1). Location and Set-Cookie are
 * skipped whatever the selection says. Past 64 headers, or past 16384 characters of names and values, later headers
 * are dropped; a value past 1024 characters is cut; either sets the flag. Exported through the kit so the 16384 total,
 * which no runtime lets through its own header-block limit, can be tested directly.
 */
export declare function selectedHeaders(raw: readonly string[], selection: HeaderSelection): {
  readonly headers: ResponseHeader[];
  readonly truncated: boolean;
};
/**
 * One connection's byte transport (byte transport design 3): GET and HEAD, and the writes it was built with, to an exact
 * request target on the connection's origin, the body returned as bytes. It shares the text transport's core, so the
 * socket, proxy, TLS, cap, cancel and lookup rules exist once. The constructor opens nothing; the first request opens
 * the first socket.
 */
export declare function createByteTransport(options: ByteTransportOptions): ByteTransport;
export {};