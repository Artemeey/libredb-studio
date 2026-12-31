import { ChannelCredentials, Client, Metadata, credentials, experimental, status } from "@grpc/grpc-js";
import { LOOKUP_UNANSWERED, LOOKUP_UNSTATED, validateHost } from "../transport-core-0543a648.js";
import { checkServerIdentity } from "node:tls";
import { lookup } from "node:dns";
import { isIP, isIPv6 } from "node:net";
import { X509Certificate, createPrivateKey } from "node:crypto";

// src/grpc/credentials.ts
/**
* The credentials of the SSL / TLS mapping: undefined is `createInsecure()`; otherwise `createSsl` with the pasted CA
* or the runtime's roots, the client pair when configured, and verify options:
* `verify: false` is `{ rejectUnauthorized: false }` (the `require` mode, or an explicit `rejectUnauthorized: false`);
* a name identity is `{ rejectUnauthorized: true }`, checked through the override name;
* an IP identity adds a `checkServerIdentity` closed over the IP, which never reads its `host` argument, because
* grpc-js hands it the override name (D132).
* The channel wraps either kind in ClosingCredentials.
*/
function grpcChannelCredentials(tls) {
	if (tls === void 0) return credentials.createInsecure();
	const pair = tls.clientCertificate;
	return credentials.createSsl(tls.ca === void 0 ? null : Buffer.from(tls.ca), pair === void 0 ? null : Buffer.from(pair.key), pair === void 0 ? null : Buffer.from(pair.cert), verifyOptions(tls));
}
function verifyOptions(tls) {
	if (!tls.verify) return { rejectUnauthorized: false };
	if (!tls.identityIsIp) return { rejectUnauthorized: true };
	const ip = tls.identity;
	return {
		rejectUnauthorized: true,
		checkServerIdentity: (_override, certificate) => checkServerIdentity(ip, certificate)
	};
}
/** What a connector of a closed channel refuses with. */
const CHANNEL_CLOSED = "The channel closed before this connection was established";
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
var ClosingCredentials = class extends ChannelCredentials {
	inner;
	/** Every socket a connector of these credentials was handed, until it closes. */
	sockets = /* @__PURE__ */ new Set();
	/** Set by the channel's close(): a connector made after it is destroyed as it is made, so it dials nothing. */
	closed = false;
	constructor(inner) {
		super();
		this.inner = inner;
	}
	_isSecure() {
		return this.inner._isSecure();
	}
	/** Only themselves, so no client shares another's subchannel, plaintext or TLS. */
	_equals(other) {
		return other === this;
	}
	_createSecureConnector(channelTarget, options, callCredentials) {
		const connector = closingConnector(this.inner._createSecureConnector(channelTarget, options, callCredentials), this.sockets);
		if (this.closed) connector.destroy();
		return connector;
	}
	/**
	* The channel's close(): ends every socket its connectors still hold, in a handshake, a session or a call, and from
	* then on destroys every connector made, one for an address grpc-js hands on after the close among them.
	*/
	endEverySocket() {
		this.closed = true;
		for (const socket of this.sockets) socket.destroy();
	}
};
function closingConnector(inner, sockets) {
	const handshaking = /* @__PURE__ */ new Map();
	let destroyed = false;
	const end = (socket, fail) => {
		socket.destroy();
		fail(/* @__PURE__ */ new Error(CHANNEL_CLOSED));
	};
	return {
		connect: (socket) => new Promise((resolve, reject) => {
			if (destroyed) {
				end(socket, reject);
				return;
			}
			sockets.add(socket);
			socket.once("close", () => sockets.delete(socket));
			handshaking.set(socket, reject);
			inner.connect(socket).then((secured) => {
				handshaking.delete(socket);
				resolve(secured);
			}, (failure) => {
				handshaking.delete(socket);
				reject(failure);
			});
		}),
		waitForReady: () => destroyed ? Promise.reject(/* @__PURE__ */ new Error(CHANNEL_CLOSED)) : inner.waitForReady(),
		getCallCredentials: () => inner.getCallCredentials(),
		destroy: () => {
			destroyed = true;
			for (const [socket, fail] of handshaking) end(socket, fail);
			inner.destroy();
		}
	};
}

// src/grpc/resolver.ts
/**
* How a channel of this entry dials only addresses its caller's lookup answered: a grpc-js resolver of the SDK's own
* scheme, which hands grpc-js IP literals only, and a gate in the channel's credentials, which holds every TCP connect
* until the lookup in flight has answered and refuses it while that answer is a refusal.
*
* grpc-js resolves a `dns:` target's name itself, so a check of the name before the dial would be believed and not
* hold. A channel of this entry is built on `<LOOKUP_SCHEME>:<host>:<port>` instead, and the resolver registered for
* that scheme (`experimental.registerResolver`, a documented hook) asks the channel's own lookup, the one its caller's
* lookup source answered when the channel opened, and publishes only the IP literals that lookup answered. grpc-js
* dials each published address with `net.connect` and no lookup of its own (grpc-js 1.14.7, `transport.ts`), and an IP
* literal reaches no resolver, so no name grpc-js could resolve on its own ever reaches a socket.
*
* The lookup reaches the resolver in a per-channel dial record, handed through one channel option whose key starts
* with `experimental.SUBCHANNEL_ARGS_EXCLUDE_KEY_PREFIX`: grpc-js hands a resolver its channel's options and leaves
* such keys out of the subchannel arguments, so the subchannel pool key is unchanged. The resolver throws when the
* record did not reach it, so a grpc-js change that stops passing the options fails the channel's first call, never
* silently.
*
* Why the gate: after a connection drops, grpc-js asks the resolver again and, in the same turn, dials the address it
* holds (`ResolvingLoadBalancer.exitIdle`), so a late refusal of the lookup would land after that dial. The gate is
* the connector's `waitForReady()`, which grpc-js awaits before every TCP connect (the hook `ClosingCredentials` uses
* to refuse a dial after close): it waits for the lookup in flight, then refuses while the latest answer is a refusal.
* An error result alone would not stop that dial, since grpc-js keeps the addresses it holds when a resolution fails.
*
* What it does not give: a dial grpc-js already requested toward an address of an earlier answer can still go out
* after a later answer admitted a different set, because a connector is not told its address; that address was itself
* answered by the lookup. A connection already established is not checked again. And when the lookup fails with the
* resolver's own error (`syscall` "getaddrinfo", such as ENOTFOUND), the addresses an earlier answer admitted stay
* dialable, as under grpc-js's own resolver.
*
* Nothing here knows about an engine. Server-only.
*/
/**
* The scheme a channel of this entry is built on, registered with grpc-js when a channel opens. Every SDK copy that
* shares one grpc-js registers the same class shape under it, with the same record key and the same authority rule.
*/
const LOOKUP_SCHEME = "provider-sdk-lookup";
/** The channel option that carries the dial record to the resolver, left out of the subchannel arguments. */
const DIAL_RECORD_KEY = `${experimental.SUBCHANNEL_ARGS_EXCLUDE_KEY_PREFIX}.provider_sdk_dial_record`;
/** What the resolver throws when it was built without its channel's dial record. */
const RECORD_MISSING = "The gRPC resolver was built without its channel's dial record, so it resolves nothing: the installed grpc-js no longer hands a resolver its channel's options";
/** The refusal of an answer holding anything but IP literals of their stated family, or holding none. */
const UNUSABLE_ANSWER = "The channel's lookup answered something other than IP addresses, so nothing was dialled";
/** The refusal of a lookup that failed with a value that is not an object. */
const NOT_AN_ERROR = "The channel's lookup failed with a value that is not an error object, so nothing was dialled";
/** The details grpc-js reads for a resolution the lookup refused; a call with no transport reads the refusal itself. */
const REFUSED_DETAILS = "Name resolution was refused by the channel's lookup";
/**
* One channel's dial state, shared by its resolver and its gate: the lookup the caller's source answered, the host and
* port of the target, the refusal the latest answer holds, and whether a lookup is in flight.
*/
var DialRecord = class {
	lookup;
	host;
	port;
	/** The latest answer's refusal, the very object the lookup raised; null once an answer admitted addresses. */
	latestRefusal = null;
	/** Settles when the lookup in flight has answered and its answer was published. */
	pending = null;
	release = null;
	constructor(lookup, host, port) {
		this.lookup = lookup;
		this.host = host;
		this.port = port;
	}
	/** The refusal the latest answer holds, or null. */
	refusal() {
		return this.latestRefusal;
	}
	refused(refusal) {
		this.latestRefusal = refusal;
	}
	/** A lookup started: the gate waits from here until `settle()`. */
	hold() {
		if (this.pending !== null) return;
		this.pending = new Promise((resolve) => {
			this.release = resolve;
		});
	}
	/** The lookup's answer was published: the gate may read it. */
	settle() {
		const release = this.release;
		this.pending = null;
		this.release = null;
		release?.();
	}
	/** Resolves once no lookup is in flight. */
	settled() {
		return this.pending ?? Promise.resolve();
	}
};
/** The lookup a source's null answer stands for: the runtime's own, the call grpc-js's own resolver makes. */
const RUNTIME_LOOKUP = lookup;
/** The addresses of an answer, or null when it holds anything but IP literals of their stated family, or none. */
function addressesOf(answer, family) {
	const entries = Array.isArray(answer) ? answer : [{
		address: answer,
		family
	}];
	if (entries.length === 0) return null;
	const addresses = [];
	for (const entry of entries) {
		const { address, family: stated } = entry ?? {};
		if (typeof address !== "string" || stated !== 4 && stated !== 6 || isIP(address) !== stated) return null;
		addresses.push(address);
	}
	return addresses;
}
/** Whether `error` is the resolver's own failure, which grpc-js's own resolver would have met too. */
function isResolverError(error) {
	return error.syscall === "getaddrinfo";
}
/**
* The resolver of LOOKUP_SCHEME. A literal host is published once per life, never asked of the lookup (the caller's
* source checked it when the channel opened). A name is asked of the record's lookup with `{ all: true }`, one lookup
* in flight at most; a request that arrives while an answer is being published is not a new question, which bounds
* re-resolution by the subchannels' own backoff, since grpc-js's pick_first asks again inside a publication whose
* addresses all failed. An answer is published only when every entry is an IP literal of its stated family; the
* resolver's own error is published in grpc-js's own words; any other error is kept on the record as the refusal and
* published as UNAVAILABLE. Every answer is handled in a later turn, so a lookup that calls back at once is never
* answered inside `updateResolution()`. `destroy()` forgets the answer in flight, since grpc-js reuses the instance
* after its idle timeout.
*/
var LookupResolver = class {
	listener;
	record;
	/** `<host>:<port>` as the target writes it, an IPv6 literal in brackets. */
	path;
	literal;
	generation = 0;
	inFlight = false;
	publishing = false;
	literalPublished = false;
	constructor(target, listener, options) {
		this.listener = listener;
		const record = options[DIAL_RECORD_KEY];
		if (!(record instanceof DialRecord)) throw new Error(RECORD_MISSING);
		this.record = record;
		this.path = target.path;
		this.literal = isIP(record.host) !== 0;
	}
	/** The authority grpc-js's own `dns:` resolver answers: the target's `<host>:<port>`, as written. */
	static getDefaultAuthority(target) {
		return target.path;
	}
	updateResolution() {
		if (this.publishing || this.inFlight) return;
		const { host } = this.record;
		if (this.literal) {
			if (this.literalPublished) return;
			this.literalPublished = true;
			this.ask((answer) => answer(null, host, isIP(host)));
			return;
		}
		this.ask((answer) => this.record.lookup(host, { all: true }, answer));
	}
	/**
	* Forgets the answer in flight, which is then never published, and resets. The record stays held until the next
	* answer, so a connector waiting at the gate dials nothing on the forgotten one.
	*/
	destroy() {
		this.generation++;
		this.inFlight = false;
		this.literalPublished = false;
	}
	/** Starts one question; its answer is handled in a later turn, only by the generation that asked, and only once. */
	ask(start) {
		const generation = this.generation;
		this.inFlight = true;
		this.record.hold();
		let answered = false;
		const answer = (error, addresses, family) => {
			if (answered) return;
			answered = true;
			setImmediate(() => this.answered(generation, error, addresses, family));
		};
		try {
			start(answer);
		} catch (thrown) {
			answer(thrown ?? /* @__PURE__ */ new Error(NOT_AN_ERROR));
		}
	}
	answered(generation, error, answer, family) {
		if (generation !== this.generation) return;
		this.inFlight = false;
		if (error !== null && error !== void 0) {
			if (typeof error !== "object") this.refuse(/* @__PURE__ */ new Error(NOT_AN_ERROR));
			else if (isResolverError(error)) {
				this.record.refused(null);
				this.publish(experimental.statusOrFromError({
					code: status.UNAVAILABLE,
					details: `Name resolution failed for target dns:${this.path}`,
					metadata: new Metadata()
				}));
			} else this.refuse(error);
			return;
		}
		const addresses = addressesOf(answer, family);
		if (addresses === null) {
			this.refuse(/* @__PURE__ */ new Error(UNUSABLE_ANSWER));
			return;
		}
		this.record.refused(null);
		const { port } = this.record;
		this.publish(experimental.statusOrFromValue(addresses.map((host) => ({ addresses: [{
			host,
			port
		}] }))));
	}
	refuse(refusal) {
		this.record.refused(refusal);
		this.publish(experimental.statusOrFromError({
			code: status.UNAVAILABLE,
			details: REFUSED_DETAILS,
			metadata: new Metadata()
		}));
	}
	publish(result) {
		this.publishing = true;
		try {
			this.listener(result, {}, null, "");
		} finally {
			this.publishing = false;
			this.record.settle();
		}
	}
};
/** Registers the resolver under LOOKUP_SCHEME; idempotent, and called by every open, so importing changes nothing. */
function registerLookupResolver() {
	experimental.registerResolver(LOOKUP_SCHEME, LookupResolver);
}
/** What the gate refuses a dial with while the latest answer is a refusal; the call reads the refusal itself. */
const DIAL_REFUSED = "The channel's lookup refused this address, so it was not dialled";
/**
* grpc-js's own credentials, plaintext or TLS, with the gate: each connector's `waitForReady()` waits for the lookup in
* flight and refuses while the record holds a refusal, before it defers to the inner connector. The credentials equal
* only themselves, as ClosingCredentials do.
*/
var LookupGatedCredentials = class extends ChannelCredentials {
	inner;
	record;
	constructor(inner, record) {
		super();
		this.inner = inner;
		this.record = record;
	}
	_isSecure() {
		return this.inner._isSecure();
	}
	_equals(other) {
		return other === this;
	}
	_createSecureConnector(channelTarget, options, callCredentials) {
		const inner = this.inner._createSecureConnector(channelTarget, options, callCredentials);
		const record = this.record;
		return {
			connect: (socket) => inner.connect(socket),
			waitForReady: async () => {
				await record.settled();
				if (record.refusal() !== null) throw new Error(DIAL_REFUSED);
				return inner.waitForReady();
			},
			getCallCredentials: () => inner.getCallCredentials(),
			destroy: () => inner.destroy()
		};
	}
};

// src/grpc/channel.ts
/**
* The gRPC channel a provider dials with, its option set, and unary, bidirectional and server-streaming calls with a
* deadline, the call's own AbortSignal and the sent or unsent notice. Nothing here knows about an engine, and no
* provider is imported; each provider's adapter maps its own RPCs onto `openGrpcChannel` and hands it the method
* definitions its descriptor loads. Server-only.
*/
/** An HTTP/2 ping every 10 s while a call is open, where the provider states no other pause. */
const KEEPALIVE_TIME_MS = 1e4;
/** The longest pause a provider may state: past it a lost host holds a call for longer than ten minutes. */
const KEEPALIVE_TIME_MAX_MS = 6e5;
/** The connection dropped when a ping is unanswered for 6 s. */
const KEEPALIVE_TIMEOUT_MS = 6e3;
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
function grpcChannelOptions(options) {
	const keepaliveTimeMs = options.keepaliveTimeMs ?? KEEPALIVE_TIME_MS;
	if (!Number.isInteger(keepaliveTimeMs) || keepaliveTimeMs < KEEPALIVE_TIME_MS || keepaliveTimeMs > KEEPALIVE_TIME_MAX_MS) throw new RangeError(`keepaliveTimeMs must be a whole number from ${KEEPALIVE_TIME_MS} to ${KEEPALIVE_TIME_MAX_MS}`);
	return {
		"grpc.service_config_disable_resolution": 1,
		"grpc.max_receive_message_length": options.receiveCapBytes,
		"grpc.enable_http_proxy": 0,
		...options.retries === "none" ? { "grpc.enable_retries": 0 } : {},
		"grpc.keepalive_time_ms": keepaliveTimeMs,
		"grpc.keepalive_timeout_ms": KEEPALIVE_TIMEOUT_MS,
		...options.serverNameOverride === void 0 ? {} : { "grpc.ssl_target_name_override": options.serverNameOverride }
	};
}
/** The refusal of a target that is not `dns:<host>:<port>` with no authority part. */
const INVALID_TARGET = "Invalid gRPC target: expected dns:<host>:<port>, as grpcTarget writes it";
/** The host and port of a `dns:<host>:<port>` target, the host bare; a RangeError for any other form. */
function targetParts(target) {
	const path = target.startsWith("dns:") && !target.startsWith("dns:/") ? target.slice(4) : "";
	const parts = path === "" ? null : experimental.splitHostPort(path);
	if (parts === null || parts.host === "" || parts.port === void 0) throw new RangeError(INVALID_TARGET);
	return {
		host: parts.host,
		port: parts.port,
		path
	};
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
function openGrpcChannel(config) {
	const { host, port, path } = targetParts(config.target);
	const options = grpcChannelOptions({
		receiveCapBytes: config.receiveCapBytes,
		retries: config.retries,
		...config.keepaliveTimeMs === void 0 ? {} : { keepaliveTimeMs: config.keepaliveTimeMs },
		...config.tls === void 0 ? {} : { serverNameOverride: config.tls.serverNameOverride }
	});
	if (typeof config.lookup !== "function") throw new TypeError(LOOKUP_UNSTATED);
	const answered = config.lookup(host);
	if (answered !== null && typeof answered !== "function") throw new TypeError(LOOKUP_UNANSWERED);
	const record = new DialRecord(answered ?? RUNTIME_LOOKUP, host, port);
	registerLookupResolver();
	const closing = new ClosingCredentials(new LookupGatedCredentials(grpcChannelCredentials(config.tls), record));
	const client = new Client(`${LOOKUP_SCHEME}:${path}`, closing, {
		...options,
		[DIAL_RECORD_KEY]: record
	});
	const streams = /* @__PURE__ */ new Set();
	const failed = {
		unsent: config.unsent,
		record
	};
	return {
		unary: (method, request, call) => unaryCall(client, method, request, call, failed),
		bidiStream: (method, call) => openStream(client, method, call, streams, failed),
		serverStream: (method, request, call, limits) => openServerStream(client, method, request, call, limits, streams, failed),
		close: () => {
			for (const stream of streams) stream.cancel();
			client.close();
			closing.endEverySocket();
		}
	};
}
function metadataOf(call) {
	const metadata = new Metadata();
	for (const [key, value] of Object.entries(call.metadata)) metadata.set(key, value);
	return metadata;
}
/** Ends a call through `cancel` when its signal aborts, at once when it already has; returns the listener's removal. */
function cancelOnAbort(signal, cancel) {
	if (signal.aborted) {
		cancel();
		return () => void 0;
	}
	signal.addEventListener("abort", cancel, { once: true });
	return () => signal.removeEventListener("abort", cancel);
}
/**
* Whether grpc-js gave a call a transport. grpc-js 1.14.7 asks a call's credentials for its metadata only once
* a pick has handed it a connected subchannel, right before it opens the call's stream (`LoadBalancingCall.doPick`,
* load-balancing-call.ts near 183), so a call never asked was still waiting for name resolution, its metadata filters or
* its LB pick, and its request never left; a call asked is read as one whose request may have left. These credentials
* add no metadata and only note that ask.
*
* It asks again where the connection it picked was gone by then, and where the server refused to begin the call. A call
* whose `untilSent` aborted by such a time is refused the metadata, so it ends there, and counts as never sent.
*/
function pickNotice(untilSent) {
	let picked = false;
	return {
		credentials: credentials.createFromMetadataGenerator((_options, callback) => {
			picked = untilSent?.aborted !== true;
			if (picked) callback(null, new Metadata());
			else callback(/* @__PURE__ */ new Error("The call was stopped before it was sent"));
		}),
		picked: () => picked
	};
}
/**
* The failure a call raises: the provider's `unsent` error for a call one of its own signals ended before grpc-js gave it a
* transport, which grpc-js words as it words a cancel after the send, so that the provider reads the request as never
* sent; then, for an UNAVAILABLE status on a call grpc-js never gave a transport while the latest answer of the
* channel's lookup is a refusal, that refusal, the very object the lookup raised, so the caller reads its own refusal
* and nothing was sent; else grpc-js's own error.
*/
function callFailure(error, stopped, picked, rule) {
	if (stopped && !picked) return rule.unsent(error);
	const refusal = rule.record.refusal();
	if (!picked && error.code === status.UNAVAILABLE && refusal !== null) return refusal;
	return error;
}
function unaryCall(client, method, request, call, rule) {
	const { signal, signalUntilSent } = call;
	const pick = pickNotice(signalUntilSent);
	return new Promise((resolve, reject) => {
		let release = () => void 0;
		const pending = client.makeUnaryRequest(method.path, method.requestSerialize, method.responseDeserialize, request, metadataOf(call), {
			deadline: call.deadline,
			credentials: pick.credentials
		}, (error, value) => {
			release();
			if (error) reject(callFailure(error, signal.aborted || signalUntilSent?.aborted === true, pick.picked(), rule));
			else resolve(value);
		});
		const releases = [cancelOnAbort(signal, () => pending.cancel())];
		if (signalUntilSent !== void 0) releases.push(cancelOnAbort(signalUntilSent, () => {
			if (!pick.picked()) pending.cancel();
		}));
		release = () => {
			for (const each of releases) each();
		};
	});
}
/**
* A grpc-js bidirectional stream as the adapter reads it: messages in order, then the end or the call's error. It is
* one of `open` until it is cancelled, so the channel's close() can cancel it first.
*/
function openStream(client, method, call, open, rule) {
	const pick = pickNotice();
	const duplex = client.makeBidiStreamRequest(method.path, method.requestSerialize, method.responseDeserialize, metadataOf(call), {
		deadline: call.deadline,
		credentials: pick.credentials
	});
	const received = [];
	const waiting = [];
	let ended = false;
	let failure;
	duplex.on("data", (message) => {
		const reader = waiting.shift();
		if (reader === void 0) received.push(message);
		else reader.resolve(message);
	});
	duplex.on("end", () => {
		ended = true;
		for (const reader of waiting.splice(0)) reader.resolve(void 0);
	});
	duplex.on("error", (error) => {
		const raised = callFailure(error, call.signal.aborted, pick.picked(), rule);
		failure = { error: raised };
		for (const reader of waiting.splice(0)) reader.reject(raised);
	});
	const release = cancelOnAbort(call.signal, () => duplex.cancel());
	const stream = {
		write: (message) => {
			duplex.write(message);
		},
		read: () => {
			const message = received.shift();
			if (message !== void 0) return Promise.resolve(message);
			if (failure !== void 0) return Promise.reject(failure.error);
			if (ended) return Promise.resolve(void 0);
			return new Promise((resolve, reject) => waiting.push({
				resolve,
				reject
			}));
		},
		cancel: () => {
			open.delete(stream);
			release();
			duplex.cancel();
		}
	};
	open.add(stream);
	return stream;
}
/**
* A grpc-js server stream as the adapter reads it: paused, one message per read(), with a received-byte limit that
* ends the call from inside the deserializer. grpc-js deserializes up to sixteen messages ahead of a paused reader,
* so the bytes are counted where they arrive, and every counted message is kept in the stream's own queue: the
* reader gets exactly the messages that were counted, the one that reached the limit included, whatever grpc-js
* keeps buffered after a cancel. It is one of `open` until it ends in any way.
*/
function openServerStream(client, method, request, call, limits, open, rule) {
	if (!Number.isInteger(limits.maxReceivedBytes) || limits.maxReceivedBytes < 1) throw new RangeError("maxReceivedBytes must be a whole number of at least 1");
	const pick = pickNotice();
	const queued = [];
	let receivedBytes = 0;
	let truncated = false;
	let dropped = false;
	let ended = false;
	let failure;
	let taken = 0;
	let drained = 0;
	let wake;
	const notify = () => {
		const waiting = wake;
		wake = void 0;
		waiting?.();
	};
	const readable = client.makeServerStreamRequest(method.path, method.requestSerialize, (buffer) => {
		if (truncated) return method.responseDeserialize(buffer);
		receivedBytes += buffer.length;
		const message = method.responseDeserialize(buffer);
		queued.push(message);
		if (receivedBytes >= limits.maxReceivedBytes) {
			truncated = true;
			readable.cancel();
		}
		return message;
	}, request, metadataOf(call), {
		deadline: call.deadline,
		credentials: pick.credentials
	});
	const entry = { cancel: () => readable.cancel() };
	const release = cancelOnAbort(call.signal, entry.cancel);
	const finish = () => {
		open.delete(entry);
		release();
		notify();
	};
	readable.on("readable", notify);
	readable.on("end", () => {
		ended = true;
		finish();
	});
	readable.on("error", (error) => {
		if (!truncated) failure = { error: callFailure(error, call.signal.aborted, pick.picked(), rule) };
		finish();
	});
	open.add(entry);
	const drain = () => {
		while (drained < taken && readable.read() !== null) drained++;
	};
	return {
		get receivedBytes() {
			return receivedBytes;
		},
		get truncated() {
			return truncated;
		},
		read: async () => {
			for (;;) {
				if (dropped) return void 0;
				if (failure !== void 0) throw failure.error;
				const message = queued.shift();
				if (message !== void 0) {
					taken++;
					drain();
					return message;
				}
				if (ended || truncated) return void 0;
				readable.read();
				await new Promise((resolve) => {
					wake = resolve;
				});
			}
		},
		cancel: () => {
			if (dropped) return;
			dropped = true;
			truncated = true;
			queued.length = 0;
			readable.cancel();
			finish();
		}
	};
}

// src/grpc/tls.ts
/**
* The SSL / TLS panel read once for every gRPC provider (the gRPC mapping backlog D37 counts once), the TLS
* identity of one dialled host, the dial target and the endpoint host rule: what a provider hands the channel
* credentials of credentials.ts and the server-name override of channel.ts. No socket opens here: every refusal is the
* caller's error, built by the caller's words, and none repeats the value it refuses. Nothing here
* knows about an engine, and no provider is imported; server-only.
*/
/**
* One row per TLS mode of the connection's TLS settings: a record, so a mode added there fails the typecheck here until
* this table answers for it. `null` is a plaintext channel; a row names the TLS mode and whether it verifies the chain and the name when
* `rejectUnauthorized` does not decide. The chain is checked against the pasted CA when one is configured, and against
* the runtime's roots otherwise.
*/
const TLS_MODES = Object.freeze({
	disable: null,
	require: {
		mode: "require",
		verify: false
	},
	"verify-system": {
		mode: "verify-system",
		verify: true
	},
	"verify-ca": {
		mode: "verify-ca",
		verify: true
	},
	"verify-full": {
		mode: "verify-full",
		verify: true
	}
});
/** A PEM BEGIN marker with anything before it on its line, where no PEM reader opens a block (checkCa). */
const PEM_BEGIN_INSIDE_A_LINE = /[^\n]-----BEGIN/;
/** OpenSSL's trust form of a certificate, which Node reads with its trust settings and Bun reads nothing from (checkCa). */
const PEM_TRUSTED_CERTIFICATE = /-----BEGIN TRUSTED CERTIFICATE-----/;
/**
* One certificate block under a label both runtimes read, as whole lines: its BEGIN line through the
* first line that starts with an END marker, or through the end of the text when no line does (checkCa).
*/
const PEM_CERTIFICATE_BLOCK = /-----BEGIN (?:X509 )?CERTIFICATE-----[\s\S]*?(?:\n-----END [^\n]*|$)/g;
/** The two encrypted PEM key forms: PKCS#8's own label, and the header of a legacy encrypted key. */
const ENCRYPTED_PEM_KEY = /-----BEGIN ENCRYPTED PRIVATE KEY-----|^Proc-Type: 4,ENCRYPTED/m;
/** For the two ways a whole endpoint reaches Host: a URL, or `host:port`. */
const HOST_TAKES_NAME_ONLY = "Host takes a name or address only; put the port in Port and choose TLS under SSL / TLS.";
const CLIENT_PAIR = "The Client Certificate and the Client Private Key under SSL / TLS go together: add the missing one, or clear both.";
const CLIENT_CERTIFICATE_NOT_PEM = "The Client Certificate under SSL / TLS is not a PEM certificate: paste the certificate issued for this client there, and its key under Client Private Key.";
const CA_BEGIN_INSIDE_A_LINE = "The CA Certificate under SSL / TLS has a -----BEGIN marker that does not start its line: put each -----BEGIN marker at the start of a line there, with nothing before it, not even a space or a byte order mark.";
const CA_TRUSTED_FORM = "The CA Certificate under SSL / TLS holds a TRUSTED CERTIFICATE block, OpenSSL's form with trust settings, which not every runtime reads: paste the certificate in its plain PEM form there, as openssl x509 -in <file> prints it.";
const CLIENT_KEY_NOT_PEM = "The Client Private Key under SSL / TLS is not a PEM private key: paste the private key of the Client Certificate there.";
const CLIENT_KEY_ENCRYPTED = "The Client Private Key under SSL / TLS is encrypted, and SSL / TLS has no passphrase field: paste the key unencrypted there.";
const CLIENT_KEY_MISMATCH = "The Client Private Key under SSL / TLS is not the key of the Client Certificate: paste the private key issued with that certificate there.";
/** The one sentence that names the engine: whose server certificate the CA issued. */
function caNotPem(engine) {
	return `The CA Certificate under SSL / TLS is not one or more PEM certificates: paste the certificate of the CA that issued ${engine}'s server certificate there.`;
}
/**
* The SSL / TLS panel, checked whole before any of it is read, in this order:
* the panel object; the mode (absent reads as `verify-full`); `caCert`, `clientCert`, `clientKey` as text;
* `rejectUnauthorized` as a boolean; `disable` is undefined; the client pair together; the CA; the client pair.
*/
function readGrpcTlsPanel(ssl, words) {
	const panel = optionalObject(ssl, "ssl", words);
	if (panel === void 0) return void 0;
	const mode = panel.mode ?? "verify-full";
	if (typeof mode !== "string" || !Object.hasOwn(TLS_MODES, mode)) throw words.wrongType("ssl.mode", "disable, require, verify-system, verify-ca or verify-full");
	const ca = optionalText(panel.caCert, "ssl.caCert", words);
	const cert = optionalText(panel.clientCert, "ssl.clientCert", words);
	const key = optionalText(panel.clientKey, "ssl.clientKey", words);
	const rejectUnauthorized = optionalBoolean(panel.rejectUnauthorized, "ssl.rejectUnauthorized", words);
	const row = TLS_MODES[mode];
	if (row === null) return void 0;
	if (cert === void 0 !== (key === void 0)) throw words.refuse(CLIENT_PAIR);
	if (ca !== void 0) checkCa(ca, words);
	if (cert !== void 0 && key !== void 0) checkClientPair(cert, key, words);
	return {
		mode: row.mode,
		...ca === void 0 ? {} : { ca },
		...cert === void 0 || key === void 0 ? {} : { clientCertificate: {
			cert,
			key
		} },
		verify: rejectUnauthorized ?? row.verify
	};
}
/** The material with `identity` as its TLS identity; an IP identity is overridden with `ipServerName` (D132). */
function grpcTlsIdentity(material, identity, ipServerName) {
	const identityIsIp = isIP(identity) !== 0;
	return {
		mode: material.mode,
		...material.ca === void 0 ? {} : { ca: material.ca },
		...material.clientCertificate === void 0 ? {} : { clientCertificate: material.clientCertificate },
		verify: material.verify,
		identity,
		identityIsIp,
		serverNameOverride: identityIsIp ? ipServerName : identity
	};
}
/**
* `dns:<host>:<port>`, a bare IPv6 host bracketed: the target `openGrpcChannel` takes, which reads the host and port
* from it and builds the channel on the SDK's own resolver scheme, so grpc-js's own `dns:` resolver never reads it.
*/
function grpcTarget(host, port) {
	return `dns:${isIPv6(host) ? `[${host}]` : host}:${port}`;
}
/**
* A validated host, bare: a host holding a colon that is not an IPv6 literal's is a pasted endpoint, `host:port` or a
* URL, and refused with the Host sentence; every other refusal is `validateHost`'s sentence, built through
* `words.refuse`. Node's `isIPv6` also admits a zone (`::1%lo`), which validateHost then refuses in its own words.
*/
function grpcEndpointHost(host, words) {
	if (typeof host === "string" && host.includes(":") && !isIPv6(unbracketed(host))) throw words.refuse(HOST_TAKES_NAME_ONLY);
	return unbracketed(validateHost(host, words.refuse));
}
/** A host without the brackets an IPv6 literal is written in; any other host unchanged. */
function unbracketed(host) {
	return host.startsWith("[") && host.endsWith("]") ? host.slice(1, -1) : host;
}
/**
* The TLS material grpc-js's `createSsl` would otherwise meet unchecked, refused in words before any
* channel is built. Measured under Bun 1.4.2 and Node 24.14.0: `createSsl` throws the runtime's own
* code for a key that is not PEM (ERR_OSSL_PEM_NO_START_LINE under Bun, ERR_OSSL_UNSUPPORTED under
* Node) and for a key that is another certificate's (ERR_OSSL_X509_KEY_VALUES_MISMATCH), and Bun for a
* CA that holds no certificate ("Invalid CA", ERR_BORINGSSL) and for a key of another type than the
* certificate's (ERR_OSSL_X509_KEY_TYPE_MISMATCH); Node reads no certificate from such a CA, so every
* chain fails, and drops a key of another type, so the handshake goes on without the certificate.
*
* A CA is read as both runtimes' PEM readers read it, line by line, a line being what a LF ends: a
* block opens only at a line that starts with its BEGIN marker, and every other line is skipped, so a
* bundle's comment lines are kept. A BEGIN marker with anything before it on its line is refused in
* its own words, since the runtimes skip its certificate, or Bun throws "Invalid CA" when two
* certificates are joined with no line break; Node alone skips a leading byte order mark, which is
* refused as well, so one rule holds under both. Each block under the two labels both runtimes read,
* CERTIFICATE and the older X509 CERTIFICATE, is read whole with X509Certificate, from its BEGIN line
* through its END line, so a block that does not read, text after its END marker included, is refused,
* as is a field with no block. A TRUSTED CERTIFICATE block, OpenSSL's trust form, is refused in its
* own words, because Node reads it with its trust settings and Bun reads no certificate from it.
*/
function checkCa(pem, words) {
	if (PEM_BEGIN_INSIDE_A_LINE.test(pem)) throw words.refuse(CA_BEGIN_INSIDE_A_LINE);
	if (PEM_TRUSTED_CERTIFICATE.test(pem)) throw words.refuse(CA_TRUSTED_FORM);
	const notPem = caNotPem(words.engine);
	const blocks = pem.match(PEM_CERTIFICATE_BLOCK) ?? [];
	if (blocks.length === 0) throw words.refuse(notPem);
	for (const block of blocks) certificate(block, notPem, words);
}
/**
* The client certificate, the caller's own preflight of it when it has one, its key, and that the key is the
* certificate's own. Every private key form the runtimes read is taken (PKCS#8, PKCS#1 RSA and SEC1 EC); an
* encrypted key is refused in its own words, because the panel has no passphrase field and neither runtime can use
* the key without one.
*/
function checkClientPair(cert, key, words) {
	const x509 = certificate(cert, CLIENT_CERTIFICATE_NOT_PEM, words);
	const refusal = words.clientCertificateRefusal?.(x509, Date.now());
	if (refusal !== void 0) throw words.refuse(refusal);
	if (!x509.checkPrivateKey(privateKey(key, words))) throw words.refuse(CLIENT_KEY_MISMATCH);
}
function certificate(pem, refusal, words) {
	try {
		return new X509Certificate(pem);
	} catch {
		throw words.refuse(refusal);
	}
}
function privateKey(pem, words) {
	try {
		return createPrivateKey(pem);
	} catch {
		throw words.refuse(ENCRYPTED_PEM_KEY.test(pem) ? CLIENT_KEY_ENCRYPTED : CLIENT_KEY_NOT_PEM);
	}
}
/** A field that holds an object when it is present, never an array; null reads as absent. */
function optionalObject(value, field, words) {
	if (value === void 0 || value === null) return void 0;
	if (typeof value !== "object" || Array.isArray(value)) throw words.wrongType(field, "an object");
	return value;
}
/** A field that holds a string when it is present; null and the empty string read as absent. */
function optionalText(value, field, words) {
	if (value === void 0 || value === null || value === "") return void 0;
	if (typeof value !== "string") throw words.wrongType(field, "a string");
	return value;
}
/** A field that holds a boolean when it is present; null reads as absent. */
function optionalBoolean(value, field, words) {
	if (value === void 0 || value === null) return void 0;
	if (typeof value !== "boolean") throw words.wrongType(field, "true or false");
	return value;
}

export { ClosingCredentials, grpcChannelCredentials, grpcChannelOptions, grpcEndpointHost, grpcTarget, grpcTlsIdentity, openGrpcChannel, readGrpcTlsPanel };