import { LookupFunction } from "node:net";
import { HostEndpointScheme } from "./manifest-types.generated-3e8c6b11.js";
import { ConnectionOptions } from "node:tls";
/**
 * How a request that did not complete is told apart and worded: the caller's failure factory, the failure kinds, the
 * mapping of whatever the runtime raised onto a kind and a sentence, and the runtime error codes of a TLS failure.
 *
 * Every refusal and every failure is built by the caller's factory from the SDK's kind and sentence, so an error is
 * born as its caller's class and nothing is translated in a catch: Studio's factory builds its configuration and
 * transport errors, and a provider package's builds its own. A sentence names a kind, a runtime code, an origin or a
 * number, never a header, a key, a query string or a body. A failure read from a runtime error carries that error as
 * `detail.cause`, beside the sentence and never in it.
 */
/** How a request that did not complete failed. */
export type TransportFailureKind = "timeout" | "unreachable" | "aborted" | "too-large" | "redirect" | "encoding" | "tls" | "network";
/** One response header as received: the name lower-cased by the transport, the value as the runtime decoded it (latin1). */
export type ResponseHeader = readonly [name: string, value: string];
/** A refused 3xx as a byte transport saw it: its status and its selected headers, never Location or Set-Cookie. */
export interface RedirectDetail {
  readonly status: number;
  readonly headers: readonly ResponseHeader[];
  readonly headersTruncated: boolean;
}
/** What a failure carries beside its kind and sentence. */
export interface TransportFailureDetail {
  /** True only with kind "network": the answer had begun and its body had not ended when the request failed. */
  readonly truncated?: boolean;
  /** On kind "redirect" from a byte transport: the refused status and the selected headers. */
  readonly redirect?: RedirectDetail;
  /** What the runtime raised, on kinds "tls" and "network" when read from it; never part of the sentence. */
  readonly cause?: unknown;
}
/**
 * The caller's own errors. Every refusal and every failure of a transport is built by one of these, with no default:
 * a transport built without all three is refused with a TypeError naming the member it lacks.
 */
export interface TransportFailures {
  /** A refused option or request, raised before any socket. */
  refusal(message: string): Error;
  /** A request that did not complete, of any kind but "unreachable". */
  failure(kind: TransportFailureKind, message: string, detail?: TransportFailureDetail): Error;
  /**
   * A deadline that fired while the socket was still connecting, on a transport built with `reportsUnreachable`: no
   * server was reached. `endpoint` is host:port as the connection names it, the port always written, and `waitedMs`
   * the wait this request made, never a limit; the caller words it, since a wait is worded as its own messages are.
   */
  unreachable(endpoint: string, waitedMs: number): Error;
}
/** Whether a runtime error code is a TLS failure on a TLS connection; shared with `describeFetchFailure` (#1431). */
export declare function isTlsFailureCode(code: string): boolean;
/**
 * An opt-in of a transport or of one request as checked: absent or false is off, true is on, and anything else is
 * refused by name, never read as either.
 */
export declare function optedIn(failures: TransportFailures, value: unknown, name: string): boolean;
/** Builds the caller's own error from a refusal's sentence. */
type Refusal = (message: string) => Error;
export type HttpScheme = "http" | "https";
/** A validated scheme, host and port. `host` is in URL form: lower case, IPv6 in brackets. */
export interface HttpOrigin {
  readonly scheme: HttpScheme;
  readonly host: string;
  readonly port: number;
}
/** The host in URL form, or a refusal: also for a provider whose address is a host and port rather than a URL. */
export declare function validateHost(host: unknown, refusal: Refusal): string;
/** An integer port from 1 to 65535, from a number or a string of digits alone, or a refusal. */
export declare function validatePort(port: unknown, refusal: Refusal): number;
/**
 * Validate a connection's host and port for one scheme. The literal check of an egress decision is not here: a
 * provider package's sockets are checked by the lookup of its call's socket egress service, and Studio's `httpOrigin`
 * adds its own literal check between the host and the port.
 */
export declare function httpOrigin(scheme: HttpScheme, host: unknown, port: unknown, refusal: Refusal): HttpOrigin;
/**
 * An endpoint URL read from a connection's host. `scheme` is the listed scheme; `host` is in URL form (lower case, IPv6
 * in brackets), as `validateHost` answers it; `port` is the URL's port or the scheme's default; `path` is empty or
 * starts with "/", kept as written.
 */
export interface HostEndpoint {
  readonly scheme: string;
  readonly host: string;
  readonly port: number;
  readonly path: string;
}
/**
 * The endpoint URL a connection's host holds, for an engine that states its host is one: `scheme://host[:port][/path]`
 * of a listed scheme, or a refusal built by the caller's `refusal` that never repeats the text.
 *
 * It is an explicit grammar rather than the runtime's URL reader, which strips tabs, newlines and outer spaces, and
 * cannot tell a port above 65535 from an unreadable text. A text with a character outside printable ASCII, of another
 * form or scheme, with userinfo, a query or a fragment, is refused as no endpoint URL; the URL's host is held to
 * `validateHost` and its port to `validatePort`, or is the scheme's default where the URL names none and the scheme
 * states one; a scheme that leaves its default port out refuses a URL that names no port. The path is kept as written, dot segments included. A test holds it equal to the runtime's URL reader on
 * the scheme, host and port of every text it accepts.
 */
export declare function readHostEndpoint(text: unknown, schemes: readonly HostEndpointScheme[], refusal: Refusal): HostEndpoint;
/**
 * The same endpoint URL at another host and port: its scheme and path kept, `host` held to `validateHost` and `port` to
 * `validatePort`. The path cannot introduce an authority, since it is empty or starts with "/".
 */
export declare function hostEndpointAt(endpoint: HostEndpoint, host: unknown, port: unknown, refusal: Refusal): string;
/**
 * An IPv6 address as eight four-digit groups, so two spellings of one address
 * compare equal: a URL rewrites `::ffff:127.0.0.1` as `::ffff:7f00:1`. The input
 * has already passed `isIPv6`.
 */
export declare function expandIPv6(host: string): string;
/**
 * The URL of one fixed path on a validated origin, with optional query
 * parameters.
 *
 * The path must already be in the form a URL keeps: absolute, with every dynamic
 * segment passed through `encodeURIComponent`. A path the URL would rewrite, a
 * dot segment or a raw `?` for instance, is refused rather than sent somewhere
 * else.
 */
export declare function endpointUrl(origin: HttpOrigin, pathname: string, refusal: Refusal, params?: URLSearchParams): string;
/**
 * Whether `url` sits on `origin`: its scheme, its host in any spelling of one IPv6 address, and its port, the scheme's
 * default when the URL writes none.
 */
export declare function onOrigin(url: URL, origin: HttpOrigin): boolean;
/**
 * The Host header value node:http writes for this origin: host, bracketed if IPv6, with ":port" only when not the
 * scheme default. The byte transport sends it itself, so a signer signs exactly the Host that goes on the wire.
 */
export declare function originHost(origin: HttpOrigin, refusal: Refusal): string;
/**
 * The sentence that refuses a 3xx answer to `requestUrl`, or null for any other status: no redirect is followed,
 * because a followed redirect would carry the connection's credential to wherever the server pointed. It names the
 * status and only the origin of the target: a Location path or query can hold a token, and userinfo can hold a
 * password.
 */
export declare function redirectSentence(status: number, location: string | null, requestUrl: string): string | null;
/**
 * The TLS a connection states: whether the server's certificate is verified, the trust and the client pair, and the
 * identity the certificate is checked against. Stated, never defaulted: a transport refuses material whose
 * `rejectUnauthorized` is not a boolean or whose `identity` is not a non-empty string. Studio maps its SSL / TLS
 * panel's modes onto this itself; that mapping is not the SDK's, so a provider states its own verification.
 */
export interface TlsMaterial {
  readonly rejectUnauthorized: boolean;
  readonly ca?: Buffer;
  readonly cert?: Buffer;
  readonly key?: Buffer;
  /** The connection's host, or TUNNEL_FAR_END's host through an SSH tunnel; an IPv6 literal without its brackets. */
  readonly identity: string;
}
/** The TLS options a socket dial takes: the subset of node:tls's own that both `tls.connect` and the HTTPS Agent read. */
export type TlsConnectOptions = Pick<ConnectionOptions, "rejectUnauthorized" | "ca" | "cert" | "key" | "servername" | "checkServerIdentity">;
/**
 * The name half of the TLS options, for a driver that takes its own trust and client pair and needs only the name
 * added. The server name is `identity` when it is a DNS name; for an IP literal none is sent. Every certificate is
 * checked against `identity`, which through an SSH tunnel is the far end, never the local forward the socket dials; for
 * an IP identity Node's own check reads the certificate's IP SAN.
 */
export declare function tlsIdentityOptions(identity: string): Pick<TlsConnectOptions, "servername" | "checkServerIdentity">;
/**
 * The TLS options of `tls` under node:tls's own names, for `tls.connect` or an HTTPS Agent alike: its verification,
 * trust and client pair, and `tlsIdentityOptions` of its identity.
 */
export declare function tlsConnectOptions(tls: TlsMaterial): TlsConnectOptions;
/**
 * How long a pooled socket may sit idle before this side closes it (#1419): below the keep-alive of the servers this
 * transport talks to, so the client, never the server, ends an idle socket. One such server closes an idle keep-alive
 * connection after 5 s, and a request written on a pooled socket as the server closed it failed with ECONNRESET:
 * measured on 2026-10-03/04, 1 of 16 requests separated by 4.93 s pauses, none with 1 s pauses; that server's package
 * states the reading. Node and Bun both apply the Agent's `timeout` to a free socket only; a request in flight longer
 * than this is not cut by it.
 */
export declare const IDLE_SOCKET_MS = 4000;
/**
 * Asked once, with the origin's host, for the lookup every socket of a connection dials through: it throws its
 * refusal, answers the lookup, or answers null for the runtime's own resolver. A provider package passes its call's
 * socket egress service, `(host) => ctx.socketEgress.lookup(host)`.
 */
export type LookupSource = (host: string) => LookupFunction | null;
/** The host and port a server knows itself by: a host name, an IPv4 or an IPv6 address, and a port from 1 to 65535. */
export interface TransportAuthority {
  readonly host: string;
  readonly port: number;
}
/** What every transport of a connection is built with. */
export interface TransportConnectionOptions {
  /** From httpOrigin(): host and port already validated. */
  readonly origin: HttpOrigin;
  /**
   * Absent: every request's Host is the origin's. Stated, it is this host and port, and nothing else changes: the
   * socket, its lookup, the TLS identity, the check of a request's URL and every sentence stay the origin's. For a
   * server behind a tunnel, whose origin is the tunnel's local end, and which answers only to its own name.
   */
  readonly authority?: TransportAuthority | undefined;
  /** null for plaintext; an https origin states its verification and the identity it checks. */
  readonly tls: TlsMaterial | null;
  /** The connection's in-flight bound. */
  readonly maxSockets: number;
  /** Set once per connection, the credential header among them. */
  readonly headers: Readonly<Record<string, string>>;
  /** How long a pooled socket may sit idle before the transport closes it; IDLE_SOCKET_MS when absent. */
  readonly idleSocketMs?: number;
  /**
   * The lower-case names a request may carry in its own `headers`, a closed list; none when absent. A name the
   * transport or the connection sets is refused when the transport is built.
   */
  readonly requestHeaderNames?: readonly string[];
  /** Stated, never defaulted: the source of the lookup every socket of this connection dials through. */
  readonly lookup: LookupSource;
  /** Stated, never defaulted: the caller's own errors, which build every refusal and every failure. */
  readonly failures: TransportFailures;
}
/**
 * Whether `error` is the failure of a request that its signal stopped before anything of it left this process: it was
 * not asked for yet, or waited for one of the transport's sockets, for its lookup, its connect or its TLS handshake.
 * Its server has then not begun what the request asks for. False for every other value and wherever it is not known, as
 * for a request whose socket was ready and one that failed by itself: such a request may have been sent.
 */
export declare function neverSent(error: unknown): boolean;
export {};