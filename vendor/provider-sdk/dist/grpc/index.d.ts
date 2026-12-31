/**
 * `@libredb/provider-sdk/grpc`: the channel a gRPC provider dials with, its credentials and its TLS reader, under the
 * rules Studio's own gRPC engines dial under.
 *
 * - `openGrpcChannel`: one channel, with unary, bidirectional and server-streaming calls. Every call states its own
 *   deadline, a `Date`, and its own AbortSignal; a package derives both from its call context. The channel sends
 *   nothing and dials nothing until a call, and `close()` cancels every open stream first, then ends every socket its
 *   credentials still hold. The channel takes its caller's lookup source, as `/net`'s transports do, and dials only
 *   addresses that lookup answered (resolver.ts).
 * - `grpcChannelOptions`: the option set, exactly. No service config from DNS, so a `grpc_config=` TXT record installs
 *   no retry policy and no balancer; the receive cap the caller passes, so no answer past it is read; no proxy from the
 *   environment (`grpc_proxy`, `https_proxy`, `http_proxy`), so the endpoint itself is dialled; the retry stance the
 *   caller passes, "none" setting `grpc.enable_retries` 0 and "transparent" leaving the key out; an HTTP/2 ping every
 *   10 s while a call is open, and the connection dropped when one is unanswered for 6 s; and, with TLS, the TLS name
 *   override, so the TLS identity is the override in every TLS mode, never the dialled address. Never set:
 *   `grpc.default_authority`, `grpc.max_send_message_length`, `grpc.default_compression_algorithm`. channel.ts states
 *   why each holds.
 * - `grpcChannelCredentials` and `ClosingCredentials`: the channel credentials of the stated TLS material, with the
 *   IP-identity rule, and the wrapper that lets nothing of a channel outlive its close.
 * - `readGrpcTlsPanel`, `grpcTlsIdentity`, `grpcTarget`, `grpcEndpointHost`: the connection's TLS settings (a package
 *   passes `ctx.tls`) checked whole and answered as stated material, the identity of one dialled host, the dial target
 *   and the endpoint host rule. Every refusal is built by the caller's own functions and never repeats the value it
 *   refuses. The reader maps each TLS mode to whether it verifies; the channel takes that material and defaults no
 *   verification, since `verify` is required. The identity is the host the caller passes: the tunnel's far end when a
 *   tunnel carries the connection, else the host.
 *
 * grpc-js is an optional peer dependency of the SDK, pinned at exactly 1.14.7: the TLS rule for an IP identity depends
 * on grpc-js internals (the dial target is sent as the TLS server name unless `grpc.ssl_target_name_override` is set,
 * and Node 25 and later and Bun refuse an IP address there), so bumping it is a provider change, measured again with
 * this entry's suites under Bun and Node.
 * This entry imports grpc-js when it is imported, the package root does not carry it, and a package imports it from the
 * module its `open` loads, so its entry loads no driver.
 *
 * Every address a channel dials is one its caller's lookup answered: the lookup source is asked once when the channel
 * opens, with the target's bare host, and throws its refusal, answers the lookup, or answers null for the runtime's
 * own resolver. A package passes its call's socket egress service, `(host) => ctx.socketEgress.lookup(host)`, so the
 * host's egress rule holds every gRPC dial. grpc-js is handed IP literals only, never a name, a reconnect asks the
 * lookup again, and a call that never got a transport while the lookup's latest answer is a refusal rejects with that
 * refusal, the very object. channel.ts and resolver.ts state the mechanism and what it does not cover.
 *
 * Nothing here knows about an engine. Server-only.
 */
import { CallCredentials, ChannelCredentials, ChannelOptions, MethodDefinition, ServiceError, experimental } from "@grpc/grpc-js";
import { LookupSource } from "../transport-core-81b81a24.js";
import { X509Certificate } from "node:crypto";
/** The panel's TLS material, before an identity is chosen. `disable`, an absent and a null panel are no TLS. */
interface GrpcTlsMaterial {
  readonly mode: "require" | "verify-system" | "verify-ca" | "verify-full";
  /** PEM as configured; absent means the runtime's roots. */
  readonly ca?: string;
  readonly clientCertificate?: {
    readonly cert: string;
    readonly key: string;
  };
  /** False only for `require`, or an explicit `rejectUnauthorized: false`. */
  readonly verify: boolean;
}
/** The material with the identity of one dialled host. */
interface GrpcTlsOptions extends GrpcTlsMaterial {
  /** The TLS identity: the tunnel's far end when one carries the connection, else the host, bare (no IPv6 brackets). */
  readonly identity: string;
  readonly identityIsIp: boolean;
  /** Always set as `grpc.ssl_target_name_override`: the identity, or the caller's IP server name for an IP identity. */
  readonly serverNameOverride: string;
}
/** What a provider hands the shared reader so that its sentences and errors stay its own. */
interface GrpcConfigWords {
  /** The engine name a sentence carries, as the provider writes it in prose (the CA sentence names the engine's server certificate). */
  readonly engine: string;
  /** The provider's own error for a sentence, so the error is the provider's. */
  readonly refuse: (message: string) => Error;
  /** The provider's wrong-type error for a field and what it must be. */
  readonly wrongType: (field: string, expected: string) => Error;
  /** A provider's own client-certificate preflight, run after the certificate parses and before the key match. */
  readonly clientCertificateRefusal?: (x509: X509Certificate, now: number) => string | undefined;
}
/**
 * The SSL / TLS panel, checked whole before any of it is read, in this order:
 * the panel object; the mode (absent reads as `verify-full`); `caCert`, `clientCert`, `clientKey` as text;
 * `rejectUnauthorized` as a boolean; `disable` is undefined; the client pair together; the CA; the client pair.
 */
export declare function readGrpcTlsPanel(ssl: unknown, words: GrpcConfigWords): GrpcTlsMaterial | undefined;
/** The material with `identity` as its TLS identity; an IP identity is overridden with `ipServerName` (D132). */
export declare function grpcTlsIdentity(material: GrpcTlsMaterial, identity: string, ipServerName: string): GrpcTlsOptions;
/**
 * `dns:<host>:<port>`, a bare IPv6 host bracketed: the target `openGrpcChannel` takes, which reads the host and port
 * from it and builds the channel on the SDK's own resolver scheme, so grpc-js's own `dns:` resolver never reads it.
 */
export declare function grpcTarget(host: string, port: number): string;
/**
 * A validated host, bare: a host holding a colon that is not an IPv6 literal's is a pasted endpoint, `host:port` or a
 * URL, and refused with the Host sentence; every other refusal is `validateHost`'s sentence, built through
 * `words.refuse`. Node's `isIPv6` also admits a zone (`::1%lo`), which validateHost then refuses in its own words.
 */
export declare function grpcEndpointHost(host: unknown, words: GrpcConfigWords): string;
/**
 * How a channel retries a call, which each provider chooses and its doc states.
 * "transparent" is grpc-js's own default: only a call the server never processed (a refused or never-started stream)
 * is sent again, so a name that resolves to several servers fails over across them inside the channel.
 * "none" sets `grpc.enable_retries` 0: no call is ever sent twice, and every failure is the caller's explicit error.
 * Neither installs a retry policy, because no service config is ever loaded.
 */
type GrpcRetries = "transparent" | "none";
/**
 * The one option set every gRPC channel opened through this entry opens with, exactly:
 * no service config from DNS, so a `grpc_config=` TXT record installs no retry policy and no balancer;
 * the receive cap the caller passes, so no answer past it is read;
 * no proxy from the environment (`grpc_proxy`, `https_proxy`, `http_proxy`), so the endpoint itself is dialled, which
 * grpc-js otherwise asks to CONNECT to the endpoint (`mapProxyName`, http_proxy.ts);
 * the retry stance the caller passes (GrpcRetries): "none" sets `grpc.enable_retries` 0, "transparent" leaves the key
 * out;
 * an HTTP/2 ping every `keepaliveTimeMs` while a call is open, 10 s where the provider states none, and the connection
 * dropped when one is unanswered for 6 s, so a server that stops answering without closing the connection (a lost host,
 * a partition, a frozen VM) fails the call it holds; grpc-js 1.14.7 sends no ping by default (`keepaliveTimeMs` -1,
 * transport.ts);
 * and, with TLS, the TLS name override, so the TLS identity is the override in every TLS mode, never the dialled
 * address.
 * 10 s suits a server that takes a ping each 5 s. gRPC's own default for a server is stricter: one ping in five
 * minutes while it sends no data, and the connection ended with "too_many_pings" at the third that comes sooner
 * (grpc/doc/keepalive.md), which with 10 s is a call that was silent for 40 s. A provider whose server keeps that
 * default and lets a call stay silent for longer states `keepaliveTimeMs`, from a measurement its doc names; a lost
 * host is then noticed that much later. `grpc.keepalive_permit_without_calls` stays off, because such servers count a
 * ping with no call open as a strike.
 * Never set: `grpc.default_authority`, `grpc.max_send_message_length`, `grpc.default_compression_algorithm`.
 */
export declare function grpcChannelOptions(options: {
  readonly receiveCapBytes: number;
  readonly retries: GrpcRetries;
  readonly serverNameOverride?: string;
  readonly keepaliveTimeMs?: number;
}): ChannelOptions;
/** One call as a provider's adapter hands it to the channel. */
interface GrpcCall {
  /** What the adapter attaches to this call, by metadata key; nothing else is sent. */
  readonly metadata: Readonly<Record<string, string>>;
  /** The gRPC deadline of this call. */
  readonly deadline: Date;
  /** The call's own signal: its abort is `call.cancel()`, and an abort before grpc-js picked a transport is `unsent`. */
  readonly signal: AbortSignal;
}
/** One unary call, which may have a second signal. */
interface GrpcUnaryCall extends GrpcCall {
  /**
   * Stops the call as `signal` does, but only until it can be sent: while it waits for a connection, its lookup, its
   * connect and its TLS handshake among that, and before grpc-js sends it again where the server refused to begin it.
   * From then on it does nothing. The failure is the provider's `unsent` error. For a call that its server carries out
   * whoever still waits for the answer, as a commit is: one that was not sent never is, and what became of one that was
   * is what its answer says.
   */
  readonly signalUntilSent?: AbortSignal;
}
interface GrpcChannelConfig {
  /** `dns:<host>:<port>` from validated parts (`grpcTarget`), never a server's string; no other form is taken. */
  readonly target: string;
  /**
   * Stated, never defaulted: the source of the lookup that answers every address this channel dials, `/net`'s
   * `LookupSource`. It is asked once, when the channel opens, with the target's bare host (an IPv6 literal without its
   * brackets): it throws its refusal, answers the lookup, or answers null for the runtime's own resolver. A provider
   * package passes its call's socket egress service, `(host) => ctx.socketEgress.lookup(host)`.
   */
  readonly lookup: LookupSource;
  /** Undefined is plaintext. */
  readonly tls?: GrpcTlsOptions;
  /** `grpc.max_receive_message_length`; required, no default. */
  readonly receiveCapBytes: number;
  /** The provider's retry stance; required, no default. */
  readonly retries: GrpcRetries;
  /**
   * The pause between two HTTP/2 pings while a call is open, a whole number from 10,000 to 600,000; 10,000 where it is
   * left out. A provider states it where its server ends a silent call for pings that come sooner
   * (`grpcChannelOptions`).
   */
  readonly keepaliveTimeMs?: number;
  /** The provider's error for a call one of its own signals ended before grpc-js gave it a transport. */
  readonly unsent: (status: ServiceError) => Error;
}
/** One bidirectional stream, read in flowing mode: messages in order, then the end or the call's error. */
interface GrpcBidiStream {
  write(message: object): void;
  /** The next message; undefined once the server ended the stream; a rejection with the call's error. */
  read(): Promise<object | undefined>;
  /** grpc-js `call.cancel()`; the stream leaves the channel's open set. */
  cancel(): void;
}
interface GrpcServerStreamLimits {
  /** Received serialized bytes at which the stream cancels itself; required, no default. */
  readonly maxReceivedBytes: number;
}
/** One server stream, read in paused mode by one reader at a time: each read() is awaited before the next. */
interface GrpcServerStream {
  /** The next message; undefined at the server's end, after cancel() or past the limit; rejects with the call's failure. */
  read(): Promise<object | undefined>;
  /** Serialized bytes received so far, counted in the wrapped responseDeserialize, read-ahead included. */
  readonly receivedBytes: number;
  /** True once the stream ended by cancel() or by its limit, never by the server's end. */
  readonly truncated: boolean;
  /** Ends the call; pending and later reads answer undefined. Idempotent. */
  cancel(): void;
}
/** The channel of one provider connection; messages are the provider descriptor's, as its loader options read them. */
interface GrpcChannel {
  unary(method: MethodDefinition<object, object>, request: object, call: GrpcUnaryCall): Promise<object>;
  bidiStream(method: MethodDefinition<object, object>, call: GrpcCall): GrpcBidiStream;
  serverStream(method: MethodDefinition<object, object>, request: object, call: GrpcCall, limits: GrpcServerStreamLimits): GrpcServerStream;
  /** Cancels every stream still open, closes the grpc-js client, then ends every socket the credentials hold. */
  close(): void;
}
/**
 * Opens the channel; sends nothing and dials nothing. The target and the options are read first, then the caller's
 * lookup source is asked once with its bare host, and what the source throws, the refusal of a literal it does not
 * admit among them, is thrown as raised, before any grpc-js object exists. The channel is built on the SDK's own scheme
 * (`LOOKUP_SCHEME`, resolver.ts) over `ClosingCredentials(LookupGatedCredentials(grpcChannelCredentials(config.tls)))`,
 * so every address it dials is one the answered lookup gave, and its authority, TLS server name and checked name are
 * what a `dns:` target gives. `GRPC_NODE_USE_ALTERNATIVE_RESOLVER` and a `dns://<server>/` authority therefore never
 * reach these channels.
 */
export declare function openGrpcChannel(config: GrpcChannelConfig): GrpcChannel;
/**
 * The credentials of the SSL / TLS mapping: undefined is `createInsecure()`; otherwise `createSsl` with the pasted CA
 * or the runtime's roots, the client pair when configured, and verify options:
 * `verify: false` is `{ rejectUnauthorized: false }` (the `require` mode, or an explicit `rejectUnauthorized: false`);
 * a name identity is `{ rejectUnauthorized: true }`, checked through the override name;
 * an IP identity adds a `checkServerIdentity` closed over the IP, which never reads its `host` argument, because
 * grpc-js hands it the override name (D132).
 * The channel wraps either kind in ClosingCredentials.
 */
export declare function grpcChannelCredentials(tls: GrpcTlsOptions | undefined): ChannelCredentials;
/**
 * grpc-js's own credentials, plaintext or TLS, wrapped so that nothing of a channel outlives the channel's
 * close(). In grpc-js 1.14.5, `client.close()` reaches the credentials' connector only through its `destroy()`
 * (`Subchannel.unref`, subchannel.ts), which grpc-js's own connectors leave empty, and four things outlived it
 * (measured under Node 24.14.0 and Bun 1.4.2). A TLS handshake the peer never answers:
 * `Http2SubchannelConnector.connect` (transport.ts) hands the TCP socket it connected to the connector, whose
 * `connect` (`SecureConnectorImpl`, channel-credentials.ts) waits for the handshake with no bound, so the socket, and
 * the process, stayed alive. A dial after the close: `Subchannel.unref` moves only a CONNECTING or READY subchannel to
 * IDLE, and one in TRANSIENT_FAILURE dials the endpoint again when its backoff timer ends (`handleBackoffTimer`),
 * whatever its refcount, about a second after the attempt that failed. And an HTTP/2 session still waiting for the
 * peer's SETTINGS, plaintext or TLS: `createSession` (transport.ts) opens it over the connector's socket and unrefs it,
 * and only `Http2SubchannelConnector.shutdown()`, which nothing calls, would close it. And a subchannel built after
 * the close: the DNS resolver hands an IP target's address on in a setImmediate that its `destroy()` does not cancel
 * (`startResolution`, resolver-dns.ts), so a close in the event-loop iteration of the channel's first call, or of its
 * first after grpc-js's idle timeout, met a subchannel made after it, which dialled the endpoint and held the
 * connection; every connection through an SSH tunnel dials such a target, 127.0.0.1.
 * The connector below, the hook `experimental.SecureConnector` describes, ends on `destroy()` every socket still in
 * its handshake, and at once a socket handed over after it, whose TCP connect outlived the close, and fails that
 * connect itself, since Node never settles a handshake whose socket was destroyed (Bun reports ECONNRESET); and from
 * `destroy()` on it refuses `waitForReady()`, which grpc-js awaits before every TCP connect, so nothing is dialled.
 * It keeps every socket it was handed until that socket closes, and `endEverySocket()`, which the channel's close()
 * calls, ends them all and destroys every connector made after it as it is made, so a subchannel built after the close
 * only retries at grpc-js's backoff, each attempt refused before it dials. A `destroy()` alone ends no socket past its
 * handshake: grpc-js also destroys a connector when the load balancer releases a subchannel whose address left a
 * re-resolution, and then shuts its transport down gracefully, so that a call in flight, a write among them, finishes
 * with an answer.
 * The credentials equal only themselves, so no two clients share a subchannel: grpc-js's insecure credentials equal
 * any other, which would let two plaintext clients of one endpoint share one, and one client's close reach the other.
 */
export declare class ClosingCredentials extends ChannelCredentials {
  private readonly inner;
  /** Every socket a connector of these credentials was handed, until it closes. */
  private readonly sockets;
  /** Set by the channel's close(): a connector made after it is destroyed as it is made, so it dials nothing. */
  private closed;
  constructor(inner: ChannelCredentials);
  _isSecure(): boolean;
  /** Only themselves, so no client shares another's subchannel, plaintext or TLS. */
  _equals(other: ChannelCredentials): boolean;
  _createSecureConnector(channelTarget: experimental.GrpcUri, options: ChannelOptions, callCredentials?: CallCredentials): experimental.SecureConnector;
  /**
   * The channel's close(): ends every socket its connectors still hold, in a handshake, a session or a call, and from
   * then on destroys every connector made, one for an address grpc-js hands on after the close among them.
   */
  endEverySocket(): void;
}
export type { GrpcBidiStream, GrpcCall, GrpcChannel, GrpcChannelConfig, GrpcConfigWords, GrpcServerStream, GrpcServerStreamLimits, GrpcTlsMaterial, GrpcTlsOptions, GrpcUnaryCall };