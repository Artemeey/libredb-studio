import { HEADER_NAME, INVALID_MAX_RESPONSE_BYTES, SIGNER_FAILED, SWITCHED_PROTOCOLS, admit, checkedConnectionHeaders, checkedSigner, connectionOf, dispatch, endpointUrl, failuresOf, isContentType, isPositiveInteger, optedIn, originHost, perRequestHeaders, redirectSentence, retryAfterOf, signedHeaders, tooLarge, transportCore } from "./transport-core-0543a648.js";

// src/net/answer-bytes.ts
/**
* The bytes of an answer, or of the rest of one, that is read whole, kept in memory in proportion to them however small
* its parts are.
*
* A part costs an object beside its bytes, which a small one is far smaller than, so small parts are copied one behind
* the other into blocks. A larger part is kept as it came, since a copy of it would cost a large answer time and memory.
*/
/** A part of fewer bytes than this is copied into a block. */
const SMALL_PART_BYTES = 1024;
/** The size of a block, so at most a sixteenth of one is left empty by a small part that no longer fits. */
const BLOCK_BYTES = 16 * SMALL_PART_BYTES;
function answerBytes() {
	const parts = [];
	let block = Buffer.alloc(0);
	/** Where the small parts begin that are in the block and not in `parts` yet, and where the next one goes. */
	let start = 0;
	let end = 0;
	const seal = () => {
		if (end > start) parts.push(block.subarray(start, end));
		start = end;
	};
	return {
		add(part) {
			if (part.length >= SMALL_PART_BYTES) {
				seal();
				parts.push(part);
				return;
			}
			if (end + part.length > block.length) {
				seal();
				block = Buffer.allocUnsafe(BLOCK_BYTES);
				start = 0;
				end = 0;
			}
			part.copy(block, end);
			end += part.length;
		},
		bytes() {
			seal();
			return Buffer.concat(parts);
		}
	};
}

// src/net/byte-transport.ts
/**
* The byte request a provider reads stored objects with: one connection's byte transport, GET and HEAD to an exact
* request target on the connection's origin, the answer returned as bytes (byte transport design 3). It sends PUT,
* POST and DELETE only where it was built with them in `writeMethods`, so a client built without them has no way to send
* a write.
*
* It shares the text transport's core (transport-core.ts), so one Agent per connection and never the global one or
* `globalThis.fetch`, the idle socket bound, identity encoding asked for, nothing retried, a deadline or a cancel
* destroying the socket, and no header, key, query string or body in any message hold here as they hold there. In
* addition the byte transport:
* - dials every socket through the lookup the caller's `lookup` source answers for the origin's host, so a package's
*   socket egress service, which refuses link-local and metadata addresses, decides every address dialled; a refusal
*   the lookup calls back with is the request's error by reference;
* - reads each field of a request once, checks what it read and sends that, so a field that answers differently on a
*   later read never changes the method, the target, the headers, the caps or the signal a request is sent with;
* - sends a request target byte for byte as given, only after it matched the grammar below, so dot segments reach the
*   server as written;
* - takes a Range, or any request header, only as a name the transport was built with in `requestHeaderNames`;
* - sends the body of a PUT or a POST as a copy of the bytes given at the call, under the content type stated with them
*   and their length, 0 without a body; no other method carries one;
* - ends a request whose whole answer it read before its body was written, or that carried a body and was refused, with
*   that answer, and then destroys the socket, whose server may never read the body (bodyMayBeUnread); where the
*   server closed the connection with the body unread, Node can fail the write before that answer is read, and the
*   request is then a network failure;
* - destroys the socket of a request sent with `closesConnection` once its answer is read;
* - lets a request's `signalUntilSent` stop it only until it can be written, as the text transport does, so a write that
*   was not sent never is, and one that was goes on to its answer;
* - sends nothing twice, so a write that failed once its signer was called may have been carried out: the failure says
*   that no complete answer came, and what became of the write is for the caller to say;
* - reports a stored content-encoding in `contentEncoding`, repeated values joined with ", " as node:http joins them,
*   and returns its bytes as received, never decoded and never refused, counted against the cap as received;
* - with `truncateAt`, keeps the first `truncateAt` bytes of a longer body, resolves with `truncated: true`, and then
*   destroys the socket, which is never reused, and frees its socket slot only once that socket has closed;
* - besides `contentType`, `contentEncoding` and `retryAfter`, which every response carries whatever the selection
*   says, returns only the response headers its `responseHeaders` selection names, read from the raw header list in
*   received order, at most 64, 1024 characters a value and 16384 characters in all, and never Location or Set-Cookie;
* - hands a `signer` the exact method, Host, path and query, every header the transport sets and its body's bytes, just
*   before the request is written, and adds only the header names the signer lists; the transport sets Host itself, so
*   the Host signed is the Host sent, while a header node:http adds on its own, such as Connection, is never shown to it;
* - holds its connection headers to the names a request's own headers may have, so they never carry Authorization, and
*   a signer is the only way to set it;
* - admits a request again once every field has been read, and fails a request taken from the queue already cancelled
*   before it is signed, so neither is sent;
* - fails a 101 answer, with or without the upgrade headers, at once as a network failure and destroys its socket;
* - follows no redirect, and on a refused 3xx carries its status and the selected headers in the failure's
*   `detail.redirect`.
*
* Every refusal and failure is built by the caller's `failures`. The functions below that are not the factory are
* shared with the memory byte transport of `@libredb/provider-sdk/testing`, so a test double runs the request-side and
* answer-side rules this transport runs, never a copy of them. The constructor opens nothing; the first request opens
* the first socket.
*/
const WRITE_METHODS = Object.freeze([
	"PUT",
	"POST",
	"DELETE"
]);
const INVALID_WRITE_METHODS = "Invalid writeMethods: expected an array of PUT, POST and DELETE";
const METHOD_WITHOUT_BODY = "Invalid body: only a PUT or a POST carries one";
const INVALID_BODY = "Invalid body: expected bytes and, where a content type is given, type/subtype of visible ASCII and space, at most 1024 bytes";
const DETACHED_BODY = "Invalid body: the buffer of its bytes was transferred away, so they are no longer there to send";
const INVALID_TRUNCATE_AT = "Invalid truncateAt: expected a positive integer no greater than maxResponseBytes";
const INVALID_TARGET = "Invalid request target: expected a path and a query";
const INVALID_TARGET_PATH = "Invalid request path: expected an absolute path of unreserved characters, slashes and upper-case percent escapes";
const INVALID_TARGET_QUERY = "Invalid request query: expected name=value pairs of unreserved characters and upper-case percent escapes, joined by &";
const TARGET_TOO_LONG = "Invalid request target: the path and query exceed 16384 bytes";
/**
* The byte request target grammar (byte transport design 3.4): exactly the output alphabet of RFC 3986 path and query
* encoding with upper-case hex, which is SigV4's UriEncode alphabet. ASCII 0x21 to 0x7E only, so node:http's latin1
* rewrite and its unescaped-character refusal are never reached.
*/
const TARGET_PATH = /^\/(?!\/)(?:[A-Za-z0-9._~/-]|%[0-9A-F]{2})*$/;
const TARGET_QUERY_CHARACTER = "(?:[A-Za-z0-9._~-]|%[0-9A-F]{2})";
const TARGET_QUERY = new RegExp(`^(?:${TARGET_QUERY_CHARACTER}+=${TARGET_QUERY_CHARACTER}*(?:&${TARGET_QUERY_CHARACTER}+=${TARGET_QUERY_CHARACTER}*)*)?$`);
/** A fully escaped 1,024-byte key or prefix plus a long continuation token fits, below the servers' own path caps. */
const MAX_TARGET_LENGTH = 16384;
const MAX_CONTENT_TYPE_LENGTH = 1024;
const MAX_CONTENT_ENCODING_LENGTH = 64;
const INVALID_RESPONSE_HEADERS = "Invalid responseHeaders: expected at most 32 lower-case names and 8 lower-case prefixes ending in a hyphen";
const NEVER_RETURNED_LISTED = "Invalid responseHeaders: location and set-cookie are never returned";
/**
* Never handed back, even through a prefix: a Location path or query can carry a token and its userinfo a password,
* which is why the redirect refusal names only its origin, and Set-Cookie is session material no caller needs.
*/
const NEVER_RETURNED = Object.freeze(["location", "set-cookie"]);
const MAX_SELECTED_NAMES = 32;
const MAX_SELECTED_PREFIXES = 8;
const MIN_SELECTED_PREFIX_LENGTH = 3;
/** The caps on what is returned, applied whatever header limit the runtime has (byte transport design 3.5). */
const MAX_RETURNED_HEADERS = 64;
const MAX_RETURNED_VALUE_LENGTH = 1024;
const MAX_RETURNED_TOTAL_LENGTH = 16384;
/** The methods a transport sends, checked once when it is built: GET and HEAD, then the writes it was built with. */
function methodsOf(failures, writes) {
	if (writes === void 0) return ["GET", "HEAD"];
	const listed = Array.isArray(writes) ? Array.from(writes) : void 0;
	if (listed === void 0 || !listed.every((method) => WRITE_METHODS.includes(method))) throw failures.refusal(INVALID_WRITE_METHODS);
	return [
		"GET",
		"HEAD",
		...WRITE_METHODS.filter((method) => listed.includes(method))
	];
}
/** The refusal of a method the transport does not send, naming those it does. */
function invalidMethod(methods) {
	return `Invalid method: this transport sends ${methods.slice(0, -1).join(", ")} and ${methods.at(-1)} only`;
}
/** Whether a request of `method` writes a body, and so always states its length. */
function carriesBody(method) {
	return method === "PUT" || method === "POST";
}
/** A request's body as checked before any socket, read once: undefined when absent, else a copy of its bytes and type. */
function requestBodyOf(failures, method, body) {
	if (body === void 0) return void 0;
	if (!carriesBody(method)) throw failures.refusal(METHOD_WITHOUT_BODY);
	if (typeof body !== "object" || body === null) throw failures.refusal(INVALID_BODY);
	const { bytes, contentType } = body;
	if (!(bytes instanceof Uint8Array) || contentType !== void 0 && !isContentType(contentType)) throw failures.refusal(INVALID_BODY);
	if (bytes.buffer instanceof ArrayBuffer && bytes.buffer.detached) throw failures.refusal(DETACHED_BODY);
	return {
		bytes: Buffer.from(bytes),
		contentType
	};
}
/**
* The request target, read once and checked before any socket (byte transport design 3.4 and 3.8). Only a plain
* object is read, as perRequestHeaders reads a record, so a getter on a class or a Map's entries never stand in for it.
*/
function requestTargetOf(failures, target) {
	if (typeof target !== "object" || target === null) throw failures.refusal(INVALID_TARGET);
	const prototype = Object.getPrototypeOf(target);
	if (prototype !== Object.prototype && prototype !== null) throw failures.refusal(INVALID_TARGET);
	const { path, query } = target;
	if (typeof path !== "string" || typeof query !== "string") throw failures.refusal(INVALID_TARGET);
	if (!TARGET_PATH.test(path)) throw failures.refusal(INVALID_TARGET_PATH);
	if (!TARGET_QUERY.test(query)) throw failures.refusal(INVALID_TARGET_QUERY);
	if ((query === "" ? path.length : path.length + 1 + query.length) > MAX_TARGET_LENGTH) throw failures.refusal(TARGET_TOO_LONG);
	return {
		path,
		query
	};
}
/** The request target as written on the wire: the "?" only when there is a query. */
function pathAndQuery(target) {
	return target.query === "" ? target.path : `${target.path}?${target.query}`;
}
/** A header value cut to `limit` characters, or null when absent. */
function cut(value, limit) {
	return value === void 0 ? null : value.slice(0, limit);
}
/** The selection, checked once when the transport is built; absent selects nothing (byte transport design 3.5). */
function responseHeaderSelectionOf(failures, selection) {
	if (selection === void 0) return {
		names: /* @__PURE__ */ new Set(),
		prefixes: []
	};
	const names = selection.names;
	const prefixes = selection.prefixes ?? [];
	if (!Array.isArray(names) || !Array.isArray(prefixes) || names.length > MAX_SELECTED_NAMES || prefixes.length > MAX_SELECTED_PREFIXES || !names.every((name) => typeof name === "string" && HEADER_NAME.test(name)) || !prefixes.every((prefix) => typeof prefix === "string" && HEADER_NAME.test(prefix) && prefix.length >= MIN_SELECTED_PREFIX_LENGTH && prefix.endsWith("-"))) throw failures.refusal(INVALID_RESPONSE_HEADERS);
	const listed = names;
	if (listed.some((name) => NEVER_RETURNED.includes(name))) throw failures.refusal(NEVER_RETURNED_LISTED);
	return {
		names: new Set(listed),
		prefixes: [...prefixes]
	};
}
/**
* The selected headers of an answer, from its raw header list: node:http's joined headers join repeated x-amz-meta-*
* values and drop repeated etag, content-type and others, where the raw list keeps every name, value and order on both
* runtimes. Names are lower-cased here; values stay as the runtime decoded them (latin1). Location and Set-Cookie are
* skipped whatever the selection says. Past 64 headers, or past 16384 characters of names and values, later headers
* are dropped; a value past 1024 characters is cut; either sets the flag. Exported through the kit so the 16384 total,
* which no runtime lets through its own header-block limit, can be tested directly.
*/
function selectedHeaders(raw, selection) {
	const headers = [];
	let truncated = false;
	let total = 0;
	for (let index = 0; index + 1 < raw.length; index += 2) {
		const name = raw[index].toLowerCase();
		if (NEVER_RETURNED.includes(name)) continue;
		if (!selection.names.has(name) && !selection.prefixes.some((prefix) => name.startsWith(prefix))) continue;
		if (headers.length === MAX_RETURNED_HEADERS) {
			truncated = true;
			break;
		}
		const received = raw[index + 1];
		const value = received.slice(0, MAX_RETURNED_VALUE_LENGTH);
		if (value.length < received.length) truncated = true;
		if (total + name.length + value.length > MAX_RETURNED_TOTAL_LENGTH) {
			truncated = true;
			break;
		}
		total += name.length + value.length;
		headers.push([name, value]);
	}
	return {
		headers,
		truncated
	};
}
/** A host without the brackets an IPv6 literal is written in; any other host unchanged. */
function unbracketed(host) {
	return host.startsWith("[") && host.endsWith("]") ? host.slice(1, -1) : host;
}
/**
* The checks a byte transport runs when it is built, in this order: the failure factory, the write methods, the
* response-header selection, then connectionOf's (the socket bound, the scheme and TLS, the authority, the lookup source
* asked once with the origin's host, the connection headers and the request's header names), then the signer. Nothing is
* built here, so a refused selection or signer builds no Agent.
*/
function byteConnection(options) {
	const failures = failuresOf(options.failures);
	const methods = methodsOf(failures, options.writeMethods);
	const selection = responseHeaderSelectionOf(failures, options.responseHeaders);
	const { address, authorityHost, connectionHeaders, requestHeaderNames, coreSettings } = connectionOf(options, (origin) => ({
		hostname: unbracketed(origin.host),
		origin: new URL(endpointUrl(origin, "/", failures.refusal)).origin,
		host: originHost(origin, failures.refusal)
	}), {
		reportsUnreachable: false,
		headersOf: (headers) => checkedConnectionHeaders(failures, headers)
	});
	const signer = options.signer === void 0 ? void 0 : checkedSigner(failures, options.signer, connectionHeaders, requestHeaderNames);
	return {
		failures,
		methods,
		selection,
		...address,
		host: authorityHost ?? address.host,
		port: options.origin.port,
		connectionHeaders,
		requestHeaderNames,
		signer,
		coreSettings
	};
}
/**
* Reads each field of `request` once and checks it before any socket, in this order: `admitted` with its signals, the
* method, the byte cap, the cut, whether it closes its connection, the request's own headers, the body and the target,
* then `admitted` again, since a getter in the headers, the body or the target can abort a signal or close the
* transport after the first admission.
*/
function checkedByteRequest(connection, request, admitted) {
	const { failures } = connection;
	const { signal, signalUntilSent, method, maxResponseBytes, truncateAt, closesConnection: closes } = request;
	admitted({
		signal,
		signalUntilSent
	});
	if (!connection.methods.includes(method)) throw failures.refusal(invalidMethod(connection.methods));
	if (!isPositiveInteger(maxResponseBytes)) throw failures.refusal(INVALID_MAX_RESPONSE_BYTES);
	if (truncateAt !== void 0 && (!isPositiveInteger(truncateAt) || truncateAt > maxResponseBytes)) throw failures.refusal(INVALID_TRUNCATE_AT);
	const closesConnection = optedIn(failures, closes, "closesConnection");
	const perRequest = perRequestHeaders(failures, request.headers, connection.requestHeaderNames);
	const body = requestBodyOf(failures, method, request.body);
	const target = requestTargetOf(failures, request.target);
	admitted({
		signal,
		signalUntilSent
	});
	return {
		method,
		target,
		perRequest,
		body,
		signal,
		signalUntilSent,
		maxResponseBytes,
		truncateAt,
		closesConnection
	};
}
/**
* Every header one request is written with: the connection's, the request's own, Host and identity encoding, a
* body's type and length, then the signer's, which is called here once with exactly those and the request's method, Host, path,
* query and bytes. A signer that throws throws here; `signerFailure` is what the request is rejected with then.
*/
function signedByteHeaders(connection, checked) {
	const { method, target, perRequest, body } = checked;
	const headers = {
		...connection.connectionHeaders,
		...perRequest,
		host: connection.host,
		"accept-encoding": "identity",
		...body?.contentType === void 0 ? {} : { "content-type": body.contentType },
		...carriesBody(method) ? { "content-length": String(body?.bytes.length ?? 0) } : {}
	};
	if (connection.signer === void 0) return headers;
	const signed = signedHeaders(connection.failures, connection.signer, {
		method,
		host: connection.host,
		path: target.path,
		query: target.query,
		headers: Object.freeze({ ...headers }),
		body: "",
		...body === void 0 ? {} : { bodyBytes: body.bytes }
	});
	return {
		...headers,
		...signed
	};
}
/** What a request whose signer threw is rejected with: the signer's own Error, or SIGNER_FAILED for anything else. */
function signerFailure(error) {
	return error instanceof Error ? error : new Error(SIGNER_FAILED);
}
/**
* The answer's head, read before a byte of its body: a 101 refused as a network failure, the selected headers from
* the raw list, and a 3xx refused with its status and those headers as the failure's `redirect` detail. The failure is
* returned, for the caller to settle the request with; otherwise the function that builds the response.
*/
function byteAnswer(connection, checked, status, rawHeaders, joined) {
	const { failures } = connection;
	if (status === 101) return failures.failure("network", SWITCHED_PROTOCOLS);
	const selected = selectedHeaders(rawHeaders, connection.selection);
	const redirect = redirectSentence(status, joined.location ?? null, `${connection.origin}${pathAndQuery(checked.target)}`);
	if (redirect !== null) return failures.failure("redirect", redirect, { redirect: {
		status,
		headers: selected.headers,
		headersTruncated: selected.truncated
	} });
	return (bytes, truncated) => ({
		status,
		contentType: cut(joined["content-type"], MAX_CONTENT_TYPE_LENGTH),
		contentEncoding: cut(joined["content-encoding"], MAX_CONTENT_ENCODING_LENGTH),
		retryAfter: retryAfterOf(joined["retry-after"]),
		headers: selected.headers,
		headersTruncated: selected.truncated,
		bytes,
		truncated
	});
}
function cappedBody(connection, checked) {
	const { maxResponseBytes, truncateAt } = checked;
	const limit = truncateAt ?? maxResponseBytes;
	const held = answerBytes();
	let received = 0;
	return {
		take(chunk) {
			if (received + chunk.length <= limit) {
				received += chunk.length;
				held.add(chunk);
				return "kept";
			}
			if (truncateAt === void 0) return tooLarge(connection.failures, maxResponseBytes);
			held.add(chunk.subarray(0, limit - received));
			received = limit;
			return "cut";
		},
		bytes: () => held.bytes()
	};
}
/**
* The refusals every request of a transport meets first, for a caller with no core: a closed transport, then a signal
* already aborted.
*/
function admitter(failures, isClosed) {
	return (signals) => admit({
		failures,
		isClosed
	}, signals);
}
/**
* One connection's byte transport (byte transport design 3): GET and HEAD, and the writes it was built with, to an exact
* request target on the connection's origin, the body returned as bytes. It shares the text transport's core, so the
* socket, proxy, TLS, cap, cancel and lookup rules exist once. The constructor opens nothing; the first request opens
* the first socket.
*/
function createByteTransport(options) {
	const connection = byteConnection(options);
	const { failures } = connection;
	const core = transportCore(connection.coreSettings);
	const exchange = (checked) => core.queue(checked, (pending) => {
		const { method, target, signal } = checked;
		let headers;
		try {
			headers = signedByteHeaders(connection, checked);
		} catch (error) {
			pending.fail(signerFailure(error));
			return;
		}
		if (connection.signer !== void 0 && pending.settled()) return;
		dispatch(core, pending, () => ({
			options: {
				hostname: connection.hostname,
				port: connection.port,
				path: pathAndQuery(target),
				method,
				headers
			},
			...checked.body === void 0 ? {} : { body: checked.body.bytes },
			closesConnection: checked.closesConnection
		}), (answer, status, outgoing) => {
			const respond = byteAnswer(connection, checked, status, answer.rawHeaders, answer.headers);
			if (respond instanceof Error) {
				pending.fail(respond);
				return;
			}
			const body = cappedBody(connection, checked);
			answer.on("data", (chunk) => {
				const taken = body.take(chunk);
				if (taken === "kept") return;
				if (taken instanceof Error) {
					pending.fail(taken);
					return;
				}
				if (pending.resolveCut(respond(body.bytes(), true), outgoing)) {
					answer.destroy();
					outgoing.destroy();
				}
			});
			answer.on("end", () => {
				pending.ended();
				if (pending.settled()) return;
				pending.resolve(respond(body.bytes(), false));
			});
		});
	});
	return {
		async request(request) {
			return exchange(checkedByteRequest(connection, request, (signals) => admit(core, signals)));
		},
		close() {
			core.close();
		}
	};
}

export { admitter, answerBytes, byteAnswer, byteConnection, cappedBody, checkedByteRequest, createByteTransport, selectedHeaders, signedByteHeaders, signerFailure };