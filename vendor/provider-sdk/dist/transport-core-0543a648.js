import { Agent, request } from "node:http";
import { Agent as Agent$1, request as request$1 } from "node:https";
import { isIP, isIPv4, isIPv6 } from "node:net";
import { absentReading } from "./manifest/absent-readings.js";
import { checkServerIdentity } from "node:tls";

// src/net/endpoint.ts
/**
* Origins and endpoint URLs of an HTTP connection, and the endpoint URL a connection's host holds where its engine
* states one.
*
* The host and port of an HTTP connection must only ever address the configured server and the provider's own fixed
* paths. A string template such as `${scheme}://${host}:${port}/path` gives no such guarantee: a host carrying a slash,
* a question mark, a hash or an at sign rewrites the URL around it, and the request then goes to a different path or
* a different server with the connection's credential attached.
*
* So the host and port are validated before any URL exists, every URL is built with `URL` and `URLSearchParams`, and
* the built URL is checked against the intended hostname, port and path before it is handed back. A refusal names the
* field and never repeats the value, since the value may be exactly what somebody wanted to smuggle into a log or a
* toast. Every refusal is built by the caller's `refusal` from the sentence, so a provider package raises its own
* error and Studio its configuration error, and the SDK names no error class of either.
*
* Nothing here knows about a particular engine; each caller supplies its own scheme, default port and paths.
*/
/** The port a URL leaves out of its serialization for each scheme. */
const DEFAULT_PORTS = {
	http: 80,
	https: 443
};
const MAX_PORT = 65535;
const MAX_HOSTNAME_LENGTH = 253;
/**
* One DNS label: letters, digits, hyphens and the underscore a Docker Compose
* service name may carry, with no hyphen at either end.
*/
const LABEL = /^[a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9_])?$/i;
/**
* A final label a URL parser reads as a number, which turns the whole name into
* an IPv4 address: `127.1` becomes `127.0.0.1` and `0x7f` becomes `0.0.0.127`.
*/
const NUMERIC_LABEL = /^(?:\d+|0x[0-9a-f]*)$/i;
/** A dotted quad with no leading zeros, which a URL parser would read as octal. */
const IPV4 = /^(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/;
const PORT_DIGITS = /^\d{1,5}$/;
const INVALID_HOST = "Invalid host: expected a hostname, an IPv4 address or an IPv6 address";
const INVALID_PORT = `Invalid port: expected an integer from 1 to ${MAX_PORT}`;
function isHostname(host) {
	const name = host.endsWith(".") ? host.slice(0, -1) : host;
	if (name.length === 0 || name.length > MAX_HOSTNAME_LENGTH) return false;
	const labels = name.split(".");
	return labels.every((label) => LABEL.test(label)) && !NUMERIC_LABEL.test(labels[labels.length - 1]);
}
/**
* An IPv6 literal without its brackets, or null. A zone (`fe80::1%eth0`) is
* refused: a URL cannot carry one, and the percent sign is a smuggling vector.
*/
function ipv6Literal(host) {
	const address = host.startsWith("[") && host.endsWith("]") ? host.slice(1, -1) : host;
	return !address.includes("%") && isIPv6(address) ? address : null;
}
/** The host in URL form, or a refusal: also for a provider whose address is a host and port rather than a URL. */
function validateHost(host, refusal) {
	if (typeof host !== "string") throw refusal(INVALID_HOST);
	const ipv6 = ipv6Literal(host);
	if (ipv6 !== null) return `[${ipv6.toLowerCase()}]`;
	if (IPV4.test(host) || isHostname(host)) return host.toLowerCase();
	throw refusal(INVALID_HOST);
}
/** An integer port from 1 to 65535, from a number or a string of digits alone, or a refusal. */
function validatePort(port, refusal) {
	const value = typeof port === "string" && PORT_DIGITS.test(port) ? Number(port) : port;
	if (typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= MAX_PORT) return value;
	throw refusal(INVALID_PORT);
}
/**
* Validate a connection's host and port for one scheme. The literal check of an egress decision is not here: a
* provider package's sockets are checked by the lookup of its call's socket egress service, and Studio's `httpOrigin`
* adds its own literal check between the host and the port.
*/
function httpOrigin(scheme, host, port, refusal) {
	return {
		scheme,
		host: validateHost(host, refusal),
		port: validatePort(port, refusal)
	};
}
const NOT_AN_ENDPOINT = "Invalid host: expected an endpoint URL of the form scheme://host:port/path, of a scheme this connection type takes";
/** `NOT_AN_ENDPOINT` naming the schemes the connection type takes, so a reader is told which one to write. */
function notAnEndpoint(schemes) {
	return `${NOT_AN_ENDPOINT}: ${schemes.map(({ scheme }) => `${scheme}://`).join(", ")}`;
}
/** Printable ASCII, no space: a URL reader strips tabs, newlines and outer spaces silently, so they are refused here. */
const PRINTABLE_ASCII = /^[\x21-\x7e]+$/;
/** `scheme://authority` and the rest; the authority ends at the first "/", "?" or "#". */
const ENDPOINT_URL = /^([A-Za-z][A-Za-z0-9+.-]*):\/\/([^/?#]*)(.*)$/;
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
function readHostEndpoint(text, schemes, refusal) {
	if (typeof text !== "string" || !PRINTABLE_ASCII.test(text)) throw refusal(notAnEndpoint(schemes));
	const parts = ENDPOINT_URL.exec(text);
	const listed = parts === null ? void 0 : schemes.find(({ scheme }) => scheme === parts[1].toLowerCase());
	if (parts === null || listed === void 0) throw refusal(notAnEndpoint(schemes));
	const [, , authority, path] = parts;
	if (path !== "" && (!path.startsWith("/") || path.includes("?") || path.includes("#"))) throw refusal(notAnEndpoint(schemes));
	if (authority.includes("@")) throw refusal(notAnEndpoint(schemes));
	const colon = authority.indexOf(":");
	const hostEnd = authority.startsWith("[") ? authority.indexOf("]") + 1 : colon === -1 ? authority.length : colon;
	const host = validateHost(authority.slice(0, hostEnd), refusal);
	const after = authority.slice(hostEnd);
	const defaultPort = listed.defaultPort ?? absentReading("engines[].connection.hostEndpoint.schemes[].defaultPort");
	let port;
	if (after === "" && defaultPort !== null) port = defaultPort;
	else if (after.startsWith(":")) port = validatePort(after.slice(1), refusal);
	else throw refusal(INVALID_PORT);
	return Object.freeze({
		scheme: listed.scheme,
		host,
		port,
		path
	});
}
/**
* The same endpoint URL at another host and port: its scheme and path kept, `host` held to `validateHost` and `port` to
* `validatePort`. The path cannot introduce an authority, since it is empty or starts with "/".
*/
function hostEndpointAt(endpoint, host, port, refusal) {
	return `${endpoint.scheme}://${validateHost(host, refusal)}:${validatePort(port, refusal)}${endpoint.path}`;
}
/**
* An IPv6 address as eight four-digit groups, so two spellings of one address
* compare equal: a URL rewrites `::ffff:127.0.0.1` as `::ffff:7f00:1`. The input
* has already passed `isIPv6`.
*/
function expandIPv6(host) {
	let address = host.replace(/^\[|\]$/g, "").toLowerCase();
	const ipv4Tail = /(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(address);
	if (ipv4Tail) {
		const [a, b, c, d] = ipv4Tail.slice(1).map(Number);
		address = `${address.slice(0, ipv4Tail.index)}${(a << 8 | b).toString(16)}:${(c << 8 | d).toString(16)}`;
	}
	const [head, tail] = address.split("::");
	const left = head === "" ? [] : head.split(":");
	const right = tail === void 0 || tail === "" ? [] : tail.split(":");
	const zeros = tail === void 0 ? [] : Array(8 - left.length - right.length).fill("0");
	return [
		...left,
		...zeros,
		...right
	].map((group) => group.padStart(4, "0")).join(":");
}
function sameHost(actual, intended) {
	if (!intended.startsWith("[")) return actual === intended;
	return actual.startsWith("[") && expandIPv6(actual) === expandIPv6(intended);
}
function refuse(refusal, field) {
	throw refusal(`Invalid ${field}: the request URL would not address the configured ${field}, so it was not sent`);
}
/**
* The URL of one fixed path on a validated origin, with optional query
* parameters.
*
* The path must already be in the form a URL keeps: absolute, with every dynamic
* segment passed through `encodeURIComponent`. A path the URL would rewrite, a
* dot segment or a raw `?` for instance, is refused rather than sent somewhere
* else.
*/
function endpointUrl(origin, pathname, refusal, params) {
	let url;
	try {
		url = new URL(`${origin.scheme}://${origin.host}`);
	} catch {
		refuse(refusal, "host");
	}
	url.port = String(origin.port);
	url.pathname = pathname;
	if (params) url.search = params.toString();
	if (!sameHost(url.hostname, origin.host)) refuse(refusal, "host");
	if (Number(url.port || DEFAULT_PORTS[origin.scheme]) !== origin.port) refuse(refusal, "port");
	if (url.pathname !== pathname) refuse(refusal, "path");
	return url.toString();
}
/**
* Whether `url` sits on `origin`: its scheme, its host in any spelling of one IPv6 address, and its port, the scheme's
* default when the URL writes none.
*/
function onOrigin(url, origin) {
	if (url.protocol !== "http:" && url.protocol !== "https:") return false;
	const port = Number(url.port || DEFAULT_PORTS[url.protocol === "https:" ? "https" : "http"]);
	return url.protocol === `${origin.scheme}:` && sameHost(url.hostname, origin.host) && port === origin.port;
}
/**
* The Host header value node:http writes for this origin: host, bracketed if IPv6, with ":port" only when not the
* scheme default. The byte transport sends it itself, so a signer signs exactly the Host that goes on the wire.
*/
function originHost(origin, refusal) {
	return new URL(endpointUrl(origin, "/", refusal)).host;
}
/** Where a redirect points, reduced to its origin, or null when that is no http(s) URL. */
function redirectOrigin(location, requestUrl) {
	try {
		const target = new URL(location, requestUrl);
		return target.protocol === "http:" || target.protocol === "https:" ? target.origin : null;
	} catch {
		return null;
	}
}
function redirectTarget(location, requestUrl) {
	if (location === null) return "with no Location header";
	const origin = redirectOrigin(location, requestUrl);
	return origin === null ? "to a Location that is not an http or https URL" : `to ${origin}`;
}
/**
* The sentence that refuses a 3xx answer to `requestUrl`, or null for any other status: no redirect is followed,
* because a followed redirect would carry the connection's credential to wherever the server pointed. It names the
* status and only the origin of the target: a Location path or query can hold a token, and userinfo can hold a
* password.
*/
function redirectSentence(status, location, requestUrl) {
	if (status < 300 || status > 399) return null;
	return `The server answered HTTP ${status}, a redirect ${redirectTarget(location, requestUrl)}, and redirects are not followed`;
}

// src/net/failures.ts
const FAILURE_MEMBERS = Object.freeze([
	"refusal",
	"failure",
	"unreachable"
]);
/**
* The caller's failure factory, checked when a transport is built: a TypeError names the first member that is not a
* function, since there is no factory yet to refuse through.
*/
function failuresOf(value) {
	for (const member of FAILURE_MEMBERS) if (typeof (typeof value === "object" && value !== null ? value[member] : void 0) !== "function") throw new TypeError(`Invalid failures: expected a function under ${member}`);
	return value;
}
/** The longest Retry-After value kept: an HTTP date is 29 characters, and a longer value is no wait a client can read. */
const MAX_RETRY_AFTER_LENGTH = 64;
const NETWORK_FAILURE = "The request failed before a complete response arrived";
const TRUNCATED = "The server ended the response before it was complete";
/** A runtime error code named in a failure; any other value is left out of the message. */
const ERROR_CODE = /^[A-Z][A-Z0-9_]{0,63}$/;
/**
* The names both runtimes give OpenSSL's certificate verification results, X509_V_ERR_* without the prefix, measured
* on Node and on Bun 1.4.2.
*/
const CERTIFICATE_VERIFICATION_CODES = Object.freeze([
	"CERT_CHAIN_TOO_LONG",
	"CERT_HAS_EXPIRED",
	"CERT_NOT_YET_VALID",
	"CERT_REJECTED",
	"CERT_REVOKED",
	"CERT_SIGNATURE_FAILURE",
	"CERT_UNTRUSTED",
	"CRL_HAS_EXPIRED",
	"CRL_NOT_YET_VALID",
	"CRL_SIGNATURE_FAILURE",
	"DEPTH_ZERO_SELF_SIGNED_CERT",
	"ERROR_IN_CERT_NOT_AFTER_FIELD",
	"ERROR_IN_CERT_NOT_BEFORE_FIELD",
	"ERROR_IN_CRL_LAST_UPDATE_FIELD",
	"ERROR_IN_CRL_NEXT_UPDATE_FIELD",
	"HOSTNAME_MISMATCH",
	"INVALID_CA",
	"INVALID_PURPOSE",
	"PATH_LENGTH_EXCEEDED",
	"SELF_SIGNED_CERT_IN_CHAIN",
	"UNABLE_TO_DECODE_ISSUER_PUBLIC_KEY",
	"UNABLE_TO_DECRYPT_CERT_SIGNATURE",
	"UNABLE_TO_DECRYPT_CRL_SIGNATURE",
	"UNABLE_TO_GET_CRL",
	"UNABLE_TO_GET_ISSUER_CERT",
	"UNABLE_TO_GET_ISSUER_CERT_LOCALLY",
	"UNABLE_TO_VERIFY_LEAF_SIGNATURE"
]);
/**
* Handshake, identity and key-material failures: OpenSSL's reasons (ERR_SSL_), Node's TLS layer (ERR_TLS_), OpenSSL 3's
* decoders (ERR_OSSL_), and BoringSSL on Bun (ERR_BORINGSSL).
*/
const TLS_CODE_PREFIXES = Object.freeze([
	"ERR_SSL_",
	"ERR_TLS_",
	"ERR_OSSL_",
	"ERR_BORINGSSL"
]);
/**
* Node names an OpenSSL record-layer failure, such as a TLS request answered by a plaintext server ("wrong version
* number"), with the errno EPROTO and no TLS code, where Bun says ERR_SSL_WRONG_VERSION_NUMBER. Only a TLS socket
* raises it, so it is a TLS failure on a TLS connection and a network failure on any other.
*/
function isTlsCode(code, overTls) {
	return overTls && code === "EPROTO" || CERTIFICATE_VERIFICATION_CODES.includes(code) || TLS_CODE_PREFIXES.some((prefix) => code.startsWith(prefix));
}
/** Whether a runtime error code is a TLS failure on a TLS connection; shared with `describeFetchFailure` (#1431). */
function isTlsFailureCode(code) {
	return isTlsCode(code, true);
}
function ownCode(value) {
	const code = typeof value === "object" && value !== null ? value.code : void 0;
	return typeof code === "string" && ERROR_CODE.test(code) ? code : void 0;
}
/** A code on the error itself, or on its cause. */
function errorCode(error) {
	return ownCode(error) ?? (error instanceof Error ? ownCode(error.cause) : void 0);
}
/** Whether the signal stopped on its deadline, an AbortSignal.timeout(), rather than on a cancel. */
function deadlineFired(signal) {
	const reason = signal.reason;
	return reason instanceof DOMException && reason.name === "TimeoutError";
}
/** A deadline when an AbortSignal.timeout() fired, a cancellation for any other reason. */
function abortFailure(failures, signal) {
	return deadlineFired(signal) ? failures.failure("timeout", "The request did not finish within its time limit") : failures.failure("aborted", "The request was cancelled");
}
/**
* Whatever the runtime raised, as a failure whose message holds a code at most. `responded` is true once the response
* callback has run and until the body ends: a network failure then is the server ending the answer early, by a FIN or
* an RST, whichever object emits it (R20), and is never read as the answer it cut short. A TLS code stays kind "tls".
*/
function failureFrom(failures, error, signal, stopped, overTls, responded, refused) {
	if (refused(error)) return error;
	if (signal.aborted) return stopped();
	const code = errorCode(error);
	if (code !== void 0 && isTlsCode(code, overTls)) return failures.failure("tls", `The TLS connection failed (${code})`, { cause: error });
	if (responded) return failures.failure("network", TRUNCATED, { truncated: true });
	return failures.failure("network", code === void 0 ? NETWORK_FAILURE : `${NETWORK_FAILURE} (${code})`, { cause: error });
}
/** A body that passed its cap: the socket is destroyed, and the body is never read to the end. */
function tooLarge(failures, limit) {
	return failures.failure("too-large", `The response exceeded the ${limit}-byte limit for one response, so it was not read to the end`);
}
/**
* A named response header whose value, joined, passed its cap: the answer is destroyed and its body never read. The
* header is named, as a listed token, and its value never is.
*/
function responseHeaderTooLarge(failures, name, limit) {
	return failures.failure("too-large", `The response header ${name} exceeded the ${limit}-byte limit for one header value, so the response was not read`);
}
/** A named response header holding a character outside visible ASCII and space: refused unread, its value never named. */
function responseHeaderOutsideAscii(failures, name) {
	return failures.failure("encoding", `The response header ${name} held a character outside visible ASCII and space, so the response was not read`);
}
/** A content-encoding token named in a refusal; anything else is described, never echoed. */
const ENCODING_TOKEN = /^[A-Za-z0-9][A-Za-z0-9._+-]{0,31}$/;
function encodingRefusal(failures, encoding) {
	const name = encoding.trim();
	const named = ENCODING_TOKEN.test(name) ? name : "that is not a single token";
	return failures.failure("encoding", `The server answered with content-encoding ${named}, and this transport reads identity only, so the response was not read`);
}
/**
* An opt-in of a transport or of one request as checked: absent or false is off, true is on, and anything else is
* refused by name, never read as either.
*/
function optedIn(failures, value, name) {
	if (value === void 0 || value === false) return false;
	if (value === true) return true;
	throw failures.refusal(`Invalid ${name}: expected true or false`);
}
/** Whether `value` is a safe integer of at least 1: a socket bound, a byte cap, a cut. */
function isPositiveInteger(value) {
	return Number.isSafeInteger(value) && value >= 1;
}
/** The Retry-After header as received, cut to MAX_RETRY_AFTER_LENGTH characters; null when absent. */
function retryAfterOf(value) {
	return value === void 0 ? null : value.slice(0, MAX_RETRY_AFTER_LENGTH);
}

// src/net/headers.ts
/**
* The header rules of a request: the connection's headers, a request's own, a signer's and a text body's content type,
* each read once and checked before any socket; and the response headers a text transport answers, named when it is
* built.
*
* A name a transport sets for each request (Host, the framing headers, accept-encoding) is never a caller's; a
* per-request name is one of a closed list checked when the transport is built; a value is visible ASCII or space of
* at most 8192 bytes, or 1024 for a connection's and a content type, so no CR or LF splits a header. A response header
* is answered only when named, never one the transport reads or one that carries a credential or a cookie, and its value
* is visible ASCII or space of at most 8192 bytes or the response is refused unread, never cut. A refusal names a
* lower-case token at most, never a value.
*/
const INVALID_HEADER_NAMES = "Invalid requestHeaderNames: expected lower-case header names";
const UNLISTED_HEADER = "Invalid request headers: a header this transport does not list was given";
const NOT_A_RECORD = "Invalid request headers: expected a plain record of header names and values";
const INVALID_SIGNER = "Invalid signer: expected at least one lower-case header name";
const UNLISTED_SIGNATURE_HEADER = "Invalid signature headers: the signer returned a header this transport does not list";
const SIGNATURE_NOT_A_RECORD = "Invalid signature headers: expected a plain record of header names and values";
/** What a request is rejected with when its signer throws something that is not an Error. */
const SIGNER_FAILED = "The request signer failed, so the request was not sent";
/**
* Headers that frame or address a request, which node:http sets from the body and the URL. Set once per connection
* they would apply to every request: a content-length on a GET with no body makes the server wait for bytes that never
* come, and a host sends the request to another virtual host than the origin names.
*/
const TRANSPORT_HEADERS = Object.freeze([
	"content-length",
	"transfer-encoding",
	"host"
]);
/**
* Header names in lower case, so the transport's own headers below replace a caller's whatever its spelling; a header
* the transport sets for each request is refused by name, never its value. Two spellings of one name are refused with
* the byte transport's sentence, so a signer sees one unambiguous set and none is dropped silently.
*/
function lowerCased(failures, headers) {
	const lowered = Object.create(null);
	for (const [written, value] of Object.entries(headers)) {
		const name = written.toLowerCase();
		if (Object.hasOwn(lowered, name)) throw failures.refusal(`Invalid headers: ${name} is named twice`);
		if (TRANSPORT_HEADERS.includes(name)) throw failures.refusal(`Invalid headers: ${name} is set by the transport for each request`);
		lowered[name] = value;
	}
	return lowered;
}
/**
* Names a per-request header may never take: those node:http or this transport set for each request, those that frame
* or govern the connection rather than one request, and the Authorization credential, which belongs to the text
* transport's connection headers and to the byte transport's signer. Every `content-` and `proxy-` name is refused by
* its prefix.
*/
const OWNED_HEADERS = Object.freeze([
	"host",
	"transfer-encoding",
	"accept-encoding",
	"connection",
	"keep-alive",
	"te",
	"trailer",
	"upgrade",
	"expect",
	"authorization"
]);
const OWNED_HEADER_PREFIXES = ["content-", "proxy-"];
function isOwnedHeader(name) {
	return OWNED_HEADERS.includes(name) || OWNED_HEADER_PREFIXES.some((prefix) => name.startsWith(prefix));
}
/** An HTTP field name (RFC 9110 token) in lower case. */
const HEADER_NAME = /^[a-z0-9!#$%&'*+.^_`|~-]+$/;
/** Visible ASCII and space: no CR or LF to split a header, no control and nothing node:http would re-encode. */
const HEADER_VALUE = /^[\x20-\x7e]*$/;
const MAX_HEADER_VALUE_BYTES = 1024;
/**
* What a request sends for itself or a signer adds may be longer: an AWS session token from STS is longer than 1024
* bytes (backlog D262), and so is an object's name of 1024 bytes in a header, percent-encoded. Visible ASCII is one
* byte a character, so the length is the byte count.
*/
const MAX_REQUEST_VALUE_BYTES = 8192;
/**
* A header value a request, a signer or a byte transport's connection may send: a string of visible ASCII or space of
* at most `limit` bytes.
*/
function isHeaderValue(value, limit) {
	return typeof value === "string" && value.length <= limit && HEADER_VALUE.test(value);
}
const CONNECTION_NOT_A_RECORD = "Invalid headers: expected a plain record of header names and values";
const INVALID_CONNECTION_HEADER_NAME = "Invalid headers: expected lower-case header names";
/** A header name as a connection may write it: a token in either case, lower-cased only once it has passed. */
const WRITTEN_HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
/**
* The byte transport's connection headers, held to the rule a request's own headers meet but for the length of a value:
* one read of a plain record, each name a token, never a name the transport owns, and each value a string of visible
* ASCII or space of at most 1024 bytes. Authorization is an owned name, so on the byte transport a signer is the only way to set it. A name is
* held to the token rule as written and then lower-cased, as lowerCased does for the text transport, and two spellings
* of one name are refused; a header node:http sets for each request keeps lowerCased's sentence. A refusal names a
* lower-case token at most, never a value.
*/
function checkedConnectionHeaders(failures, headers) {
	const record = headers;
	if (typeof record !== "object" || record === null) throw failures.refusal(CONNECTION_NOT_A_RECORD);
	const entries = Object.entries(record);
	const prototype = Object.getPrototypeOf(record);
	if (prototype !== Object.prototype && prototype !== null || Reflect.ownKeys(record).length !== entries.length) throw failures.refusal(CONNECTION_NOT_A_RECORD);
	const checked = Object.create(null);
	for (const [written, value] of entries) {
		if (!WRITTEN_HEADER_NAME.test(written)) throw failures.refusal(INVALID_CONNECTION_HEADER_NAME);
		const name = written.toLowerCase();
		if (Object.hasOwn(checked, name)) throw failures.refusal(`Invalid headers: ${name} is named twice`);
		if (TRANSPORT_HEADERS.includes(name)) throw failures.refusal(`Invalid headers: ${name} is set by the transport for each request`);
		if (isOwnedHeader(name)) throw failures.refusal(`Invalid headers: ${name} is set by the transport or the signer, never by the connection`);
		if (!isHeaderValue(value, MAX_HEADER_VALUE_BYTES)) throw failures.refusal(`Invalid headers: the value of ${name} must be visible ASCII or space, at most ${MAX_HEADER_VALUE_BYTES} bytes`);
		checked[name] = value;
	}
	return checked;
}
/**
* The closed list of per-request header names, checked once when the transport is built: a name that is not a
* lower-case token is refused without being repeated, and one the transport or the connection owns is refused by name,
* so a request can never replace a credential, a framing header or a header every request of the connection carries.
*/
function requestHeaderNamesOf(failures, names, connection) {
	if (names !== void 0 && (!Array.isArray(names) || !Array.from(names).every((name) => typeof name === "string"))) throw failures.refusal(INVALID_HEADER_NAMES);
	const listed = new Set(names);
	for (const name of listed) {
		if (!HEADER_NAME.test(name)) throw failures.refusal(INVALID_HEADER_NAMES);
		if (OWNED_HEADERS.includes(name) || OWNED_HEADER_PREFIXES.some((prefix) => name.startsWith(prefix)) || Object.hasOwn(connection, name)) throw failures.refusal(`Invalid requestHeaderNames: ${name} is set by the transport or the connection`);
	}
	return listed;
}
const REQUEST_HEADER_REFUSALS = {
	notARecord: NOT_A_RECORD,
	unlisted: UNLISTED_HEADER,
	label: "request headers"
};
const SIGNATURE_HEADER_REFUSALS = {
	notARecord: SIGNATURE_NOT_A_RECORD,
	unlisted: UNLISTED_SIGNATURE_HEADER,
	label: "signature headers"
};
/**
* A request's own headers, checked before any socket: an unlisted name is refused without being repeated, and a value
* of the wrong kind is refused by its listed name, never its value.
*/
function perRequestHeaders(failures, headers, listed) {
	return checkedHeaderRecord(failures, headers ?? {}, listed, REQUEST_HEADER_REFUSALS);
}
/**
* The rule every header record meets, a request's own and a signer's: one read of a plain record, only listed names,
* each value visible ASCII or space of at most 8192 bytes. A refusal names a listed name, never a value.
*/
function checkedHeaderRecord(failures, record, listed, refusals) {
	const entries = Object.entries(record);
	const prototype = Object.getPrototypeOf(record);
	if (prototype !== Object.prototype && prototype !== null || Reflect.ownKeys(record).length !== entries.length) throw failures.refusal(refusals.notARecord);
	for (const [name, value] of entries) {
		if (!listed.has(name)) throw failures.refusal(refusals.unlisted);
		if (!isHeaderValue(value, MAX_REQUEST_VALUE_BYTES)) throw failures.refusal(`Invalid ${refusals.label}: the value of ${name} must be visible ASCII or space, at most ${MAX_REQUEST_VALUE_BYTES} bytes`);
	}
	return Object.fromEntries(entries);
}
/**
* The signer's names: at least one lower-case token, never a name the transport owns except `authorization`, never a
* `content-` or `proxy-` name, never a connection header and never a per-request name, so a signer can neither
* replace a credential nor a request's own header. A refused name is a listed token, so naming it repeats no value.
*/
function checkedSigner(failures, signer, connection, requestNames) {
	const given = signer.headerNames;
	const names = Array.isArray(given) ? Array.from(given) : void 0;
	if (names === void 0 || names.length === 0 || !names.every((name) => typeof name === "string" && HEADER_NAME.test(name))) throw failures.refusal(INVALID_SIGNER);
	const listed = names;
	for (const name of listed) if (OWNED_HEADERS.includes(name) && name !== "authorization" || OWNED_HEADER_PREFIXES.some((prefix) => name.startsWith(prefix)) || Object.hasOwn(connection, name) || requestNames.has(name)) throw failures.refusal(`Invalid signer: ${name} is set by the transport, the connection or the request`);
	return {
		names: new Set(listed),
		signer
	};
}
/** Calls the signer once and checks what it returned with the rule a request's own headers meet. */
function signedHeaders(failures, checked, input) {
	const record = checked.signer.sign(input);
	if (typeof record !== "object" || record === null) throw failures.refusal(SIGNATURE_NOT_A_RECORD);
	return checkedHeaderRecord(failures, record, checked.names, SIGNATURE_HEADER_REFUSALS);
}
/**
* A text body's content type: `text/` and a token subtype as written, optionally spaces, then `;` and parameters, every
* character visible ASCII or space, so no CR or LF splits the header and no control reaches a parameter.
*/
const TEXT_CONTENT_TYPE = /^text\/[A-Za-z0-9!#$%&'*+.^_`|~-]+ *(?:;[\x20-\x7e]*)?$/;
/**
* Whether `value` is a content type a text body may be sent under: a string of at most 1024 bytes that
* TEXT_CONTENT_TYPE matches. Visible ASCII is one byte a character, so the length is the byte count.
*/
function isTextContentType(value) {
	return typeof value === "string" && value.length <= MAX_HEADER_VALUE_BYTES && TEXT_CONTENT_TYPE.test(value);
}
/** A content type of any kind: a token type and subtype, then, as TEXT_CONTENT_TYPE, optional parameters. */
const CONTENT_TYPE = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+\/[A-Za-z0-9!#$%&'*+.^_`|~-]+ *(?:;[\x20-\x7e]*)?$/;
/** Whether `value` is a content type a byte body may be sent under, held to a text body's length and characters. */
function isContentType(value) {
	return typeof value === "string" && value.length <= MAX_HEADER_VALUE_BYTES && CONTENT_TYPE.test(value);
}
const INVALID_RESPONSE_HEADER_NAMES = "Invalid responseHeaderNames: expected an array of at most 8 lower-case header names";
/** The most response headers one transport may name: a client reads a few, never the whole head. */
const MAX_RESPONSE_HEADER_NAMES = 8;
/**
* Response headers that carry a credential or a cookie, never answered to a caller; every `proxy-` name is refused by
* its prefix, as Proxy-Authenticate and Proxy-Authentication-Info are of this kind.
*/
const CREDENTIAL_RESPONSE_HEADERS = Object.freeze([
	"authorization",
	"authentication-info",
	"cookie",
	"set-cookie",
	"set-cookie2",
	"www-authenticate"
]);
/**
* Response headers the text transport reads itself or frames with, beside the names a request may never set: the
* content type and Retry-After it answers, and Location, whose 3xx it refuses.
*/
const READ_RESPONSE_HEADERS = Object.freeze(["retry-after", "location"]);
/**
* The response headers a text transport answers, checked once when it is built: an array of at most eight lower-case
* tokens, counted as given, a repeat kept once. A list that is not that is refused without being repeated; a name that
* carries a credential or a cookie, or one the transport reads or sets, is refused by name, since it is a token.
* Undefined when none was named, so such a transport never reads a response header beyond its own.
*/
function responseHeaderNamesOf(failures, value) {
	if (value === void 0) return void 0;
	const names = Array.isArray(value) ? Array.from(value) : void 0;
	if (names === void 0 || names.length > MAX_RESPONSE_HEADER_NAMES || !names.every((name) => typeof name === "string" && HEADER_NAME.test(name))) throw failures.refusal(INVALID_RESPONSE_HEADER_NAMES);
	const listed = [...new Set(names)];
	for (const name of listed) {
		if (CREDENTIAL_RESPONSE_HEADERS.includes(name) || name.startsWith("proxy-")) throw failures.refusal(`Invalid responseHeaderNames: ${name} carries a credential or a cookie`);
		if (isOwnedHeader(name) || READ_RESPONSE_HEADERS.includes(name)) throw failures.refusal(`Invalid responseHeaderNames: ${name} is read or set by the transport`);
	}
	return Object.freeze(listed);
}
/**
* The longest response header value answered, after a repeated header's values are joined: twice the 4 KiB a server
* summary of a few counters needs, the signer's value cap, and below the 16 KiB head both runtimes accept by default.
* The value is read as the runtime decoded it, latin1, one character a byte, so the length is the byte count.
*/
const MAX_RESPONSE_HEADER_VALUE_BYTES = 8192;
/**
* The named response headers of one answer, read from `rawHeaders`, which keeps every line as received where
* `headers` joins or drops repeats, with names lower-cased. Every named header is an own key: null when the answer did
* not carry it, "" when it carried an empty value, and a repeated one its values joined with ", " in the order
* received (RFC 9110 section 5.3); an unnamed header is never a key. A value over MAX_RESPONSE_HEADER_VALUE_BYTES or
* outside visible ASCII and space is the failure returned instead, naming the header and never its value.
*/
function answeredHeaders(failures, rawHeaders, names) {
	const values = new Map(names.map((name) => [name, []]));
	for (let index = 0; index + 1 < rawHeaders.length; index += 2) values.get(rawHeaders[index].toLowerCase())?.push(rawHeaders[index + 1]);
	const entries = [];
	for (const [name, received] of values) {
		const value = received.length === 0 ? null : received.join(", ");
		if (value !== null && value.length > MAX_RESPONSE_HEADER_VALUE_BYTES) return responseHeaderTooLarge(failures, name, MAX_RESPONSE_HEADER_VALUE_BYTES);
		if (value !== null && !HEADER_VALUE.test(value)) return responseHeaderOutsideAscii(failures, name);
		entries.push([name, value]);
	}
	return Object.freeze(Object.fromEntries(entries));
}

// src/net/tls.ts
/**
* The TLS options of a connection under node:tls's own names, for an HTTPS Agent or a plain `tls.connect` alike.
*/
/**
* The name half of the TLS options, for a driver that takes its own trust and client pair and needs only the name
* added. The server name is `identity` when it is a DNS name; for an IP literal none is sent. Every certificate is
* checked against `identity`, which through an SSH tunnel is the far end, never the local forward the socket dials; for
* an IP identity Node's own check reads the certificate's IP SAN.
*/
function tlsIdentityOptions(identity) {
	return {
		...isIP(identity) === 0 ? { servername: identity } : {},
		checkServerIdentity: (_dialled, certificate) => checkServerIdentity(identity, certificate)
	};
}
/**
* The TLS options of `tls` under node:tls's own names, for `tls.connect` or an HTTPS Agent alike: its verification,
* trust and client pair, and `tlsIdentityOptions` of its identity.
*/
function tlsConnectOptions(tls) {
	return {
		rejectUnauthorized: tls.rejectUnauthorized,
		...tls.ca === void 0 ? {} : { ca: tls.ca },
		...tls.cert === void 0 ? {} : { cert: tls.cert },
		...tls.key === void 0 ? {} : { key: tls.key },
		...tlsIdentityOptions(tls.identity)
	};
}

// src/net/transport-core.ts
/**
* The core a transport factory is built from: one connection's checks, its own keep-alive Agent, its socket queue,
* close() and the dispatch of one request on that Agent.
*
* The text transport (`createTextTransport`) and the byte transport (`createByteTransport`) are both built from these.
* None of them is exported from the entry: a provider package dials through the two transports.
*/
/**
* How long a pooled socket may sit idle before this side closes it (#1419): below the keep-alive of the servers this
* transport talks to, so the client, never the server, ends an idle socket. One such server closes an idle keep-alive
* connection after 5 s, and a request written on a pooled socket as the server closed it failed with ECONNRESET:
* measured on 2026-10-03/04, 1 of 16 requests separated by 4.93 s pauses, none with 1 s pauses; that server's package
* states the reading. Node and Bun both apply the Agent's `timeout` to a free socket only; a request in flight longer
* than this is not cut by it.
*/
const IDLE_SOCKET_MS = 4e3;
const INVALID_MAX_SOCKETS = "Invalid maxSockets: expected a positive integer";
/** A request's byte cap that is not a positive integer, refused by both factories. */
const INVALID_MAX_RESPONSE_BYTES = "Invalid maxResponseBytes: expected a positive integer";
const SCHEME_MISMATCH = "Invalid TLS settings: an https origin needs TLS material, and an http origin takes none";
const TLS_UNSTATED = "Invalid TLS settings: an https origin states whether the server's certificate is verified and the identity it is checked against";
/** The refusal of a lookup source that is not a function; the gRPC channel refuses with it too. */
const LOOKUP_UNSTATED = "Invalid lookup: expected the source of the lookup this connection's sockets dial through";
/** The refusal of a source that answered neither a lookup nor null; the gRPC channel refuses with it too. */
const LOOKUP_UNANSWERED = "Invalid lookup: the source answered neither a lookup nor null";
/** What a request is failed with when its transport is closed: kind "aborted", on every transport. */
const CLOSED = "The connection was closed, so the request did not complete";
/** A 101 answer, refused on every transport as a network failure. */
const SWITCHED_PROTOCOLS = "The server switched the connection to another protocol, and this transport reads HTTP only, so the response was not read";
const INVALID_AUTHORITY = "Invalid authority: expected the host and the port the server behind this connection knows itself by";
/** Marks the failure of a request that its signal stopped before anything of it left this process. */
const NEVER_SENT = Symbol("neverSent");
/**
* `failure`, marked as that of a request that never left. The mark is not enumerable, so that no log shows it. An error
* the package froze takes none, and its request counts as one that may have been sent.
*/
function asNeverSent(failure) {
	return Object.isExtensible(failure) ? Object.defineProperty(failure, NEVER_SENT, { value: true }) : failure;
}
/**
* Whether `error` is the failure of a request that its signal stopped before anything of it left this process: it was
* not asked for yet, or waited for one of the transport's sockets, for its lookup, its connect or its TLS handshake.
* Its server has then not begun what the request asks for. False for every other value and wherever it is not known, as
* for a request whose socket was ready and one that failed by itself: such a request may have been sent.
*/
function neverSent(error) {
	return error instanceof Error && NEVER_SENT in error;
}
/**
* Whether the server may never read the body of a request it has answered whole, so that a later request on the same
* connection would wait for its own deadline: the body is not written yet, or the answer refuses a request that
* carried one. `writableFinished` cannot settle the second, since it says that the kernel took the bytes and not that
* the server read them, and how many the kernel takes differs by system.
*
* One rule for both transports, though many engines answer a statement they cannot parse with a 400 on a healthy
* connection. The next request then pays for a new one: one round trip more, two with TLS, and about 1 ms of work
* (measured on Node 24.24.0 and Bun 1.5.0 with a round trip of 20 ms: 21 ms became 41 ms, and 63 ms with TLS). A
* statement sent more than IDLE_SOCKET_MS after the last one pays that anyway, and no provider ties a session to a
* socket: what a server keeps between requests is named in a header or a body.
*/
function bodyMayBeUnread(outgoing, answer) {
	if (!outgoing.writableFinished) return true;
	return (answer?.statusCode ?? 0) >= 400 && Number(outgoing.getHeader("content-length") ?? 0) > 0;
}
/**
* One connection's Agent and queue: its own keep-alive Agent, never the global one. Nothing is opened here; the first
* request opens the first socket.
*/
function transportCore(settings) {
	const { tls, maxSockets, unreachableEndpoint, failures } = settings;
	const refusals = /* @__PURE__ */ new WeakSet();
	const resolverError = (error) => error.syscall === "getaddrinfo";
	const answered = settings.lookup;
	const lookup = answered === null ? null : (hostname, options, callback) => answered(hostname, options, (error, ...answer) => {
		if (typeof error === "object" && error !== null && !resolverError(error)) refusals.add(error);
		callback(error, ...answer);
	});
	const refused = (error) => typeof error === "object" && error !== null && refusals.has(error);
	const shared = {
		keepAlive: true,
		timeout: settings.idleSocketMs ?? 4e3,
		maxSockets,
		...lookup === null ? {} : { lookup }
	};
	const { originServerName } = settings;
	const named = originServerName === void 0 ? {} : { servername: originServerName };
	const agent = tls === null ? new Agent(shared) : new Agent$1({
		...shared,
		...named,
		...tlsConnectOptions(tls)
	});
	const send = tls === null ? request : request$1;
	/**
	* Each request in flight or waiting for a socket, by the function that stops it. close() stops them all before it
	* destroys the Agent: destroying the Agent alone hands a queued request a new socket and sends it after the close.
	*/
	const active = /* @__PURE__ */ new Set();
	let closed = false;
	/**
	* The transport holds the requests beyond maxSockets itself and hands one to the Agent only when a socket is free,
	* because the Agent keeps a request destroyed in its own queue and later dials a socket for it, so a cancel would
	* still cost a lookup and a handshake. A request stopped while it waits here never reaches the Agent, nor is it signed,
	* also where one signal stops it and the request ahead of it (start).
	*/
	let sending = 0;
	const waiting = [];
	let draining = false;
	/** The next waiting request when a slot is free; none after close(), which stops every waiting request itself. */
	const startable = () => !closed && sending < maxSockets ? waiting.shift() : void 0;
	/**
	* Starts waiting requests while a socket slot is free, in one loop. A request can fail as it starts, as a signer that
	* throws does, and its failure frees its slot and calls back in here; that call returns at once and this loop starts
	* the next, so a long queue of such failures never nests one start inside another and cannot overflow the stack.
	*/
	const drain = () => {
		if (draining) return;
		draining = true;
		try {
			for (let start = startable(); start !== void 0; start = startable()) start();
		} finally {
			draining = false;
		}
	};
	const release = () => {
		sending -= 1;
		drain();
	};
	const queue = ({ signal, signalUntilSent }, begin) => new Promise((resolve, reject) => {
		const queuedAt = Date.now();
		let outgoing;
		let closesConnection = false;
		let incoming;
		let settled = false;
		let started = false;
		let refuse = reject;
		let connection;
		let connectionClosed = false;
		const onConnectionClose = () => {
			connectionClosed = true;
		};
		let responded = false;
		const settle = (closing) => {
			if (settled) return false;
			settled = true;
			active.delete(fail);
			signal.removeEventListener("abort", onAbort);
			signalUntilSent?.removeEventListener("abort", onAbortUnsent);
			connection?.off("close", onConnectionClose);
			if (!started) waiting.splice(waiting.indexOf(start), 1);
			else if (closing === void 0 || connectionClosed) release();
			else closing.once("close", release);
			return true;
		};
		const fail = (failure, ofConnection = false) => {
			const closing = incoming === void 0 || responded ? outgoing : void 0;
			if (!settle(closing?.closed === true ? void 0 : closing)) return;
			incoming?.destroy();
			outgoing?.destroy();
			refuse(failure, ofConnection);
		};
		const stopped = (by = signal) => {
			const socket = outgoing?.socket;
			const connecting = outgoing !== void 0 && (socket === null || socket === void 0 || socket.connecting);
			return unreachableEndpoint !== null && connecting && deadlineFired(by) ? failures.unreachable(unreachableEndpoint, Date.now() - queuedAt) : abortFailure(failures, by);
		};
		const failWith = (error) => fail(failureFrom(failures, error, signal, stopped, tls !== null, responded, refused), true);
		const isUnsent = () => {
			const socket = outgoing?.socket;
			return incoming === void 0 && (socket === null || socket === void 0 || socket.connecting || socket.secureConnecting === true);
		};
		const onAbort = () => fail(isUnsent() ? asNeverSent(stopped()) : stopped());
		const onAbortUnsent = () => {
			if (isUnsent()) fail(asNeverSent(stopped(signalUntilSent)));
		};
		const pending = {
			sent: (request, closes) => {
				outgoing = request;
				closesConnection = closes;
			},
			answered: (answer) => {
				incoming = answer;
				responded = true;
				signalUntilSent?.removeEventListener("abort", onAbortUnsent);
			},
			ended: () => {
				responded = false;
			},
			handOver: (value, failed) => {
				refuse = failed;
				connection = incoming.socket;
				connection.once("close", onConnectionClose);
				resolve(value);
			},
			resolve: (value, closes = false) => {
				const closing = (outgoing !== void 0 && (closes || closesConnection || bodyMayBeUnread(outgoing, incoming)) ? outgoing.socket : null) ?? void 0;
				if (!settle(closing)) return false;
				closing?.destroy();
				resolve(value);
				return true;
			},
			resolveCut: (value, closing) => {
				if (!settle(closing)) return false;
				resolve(value);
				return true;
			},
			fail,
			failWith,
			settled: () => settled
		};
		const start = () => {
			started = true;
			sending += 1;
			if (signal.aborted) onAbort();
			else if (signalUntilSent?.aborted) onAbortUnsent();
			else begin(pending);
		};
		active.add(fail);
		signal.addEventListener("abort", onAbort, { once: true });
		signalUntilSent?.addEventListener("abort", onAbortUnsent, { once: true });
		if (sending < maxSockets) start();
		else waiting.push(start);
	});
	return {
		agent,
		send,
		failures,
		isClosed: () => closed,
		queue,
		close() {
			closed = true;
			for (const stop of [...active]) stop(failures.failure("aborted", CLOSED));
			agent.destroy();
		}
	};
}
/**
* The Host of a stated authority, written as a client that dials that server writes it, without the scheme's own port;
* read once, so a getter cannot answer another than was checked.
*/
function authorityHostOf(failures, scheme, stated) {
	if (stated === void 0) return void 0;
	const refusal = () => failures.refusal(INVALID_AUTHORITY);
	if (typeof stated !== "object" || stated === null) throw refusal();
	const { host, port } = stated;
	if (typeof port !== "number") throw refusal();
	return originHost(httpOrigin(scheme, host, port, refusal), refusal);
}
/**
* The checks both factories run when a transport is built, in this order, and the settings of the core they then share.
* `address` reads the origin once the guard has passed it: the text factory's origin string and Host, the byte
* factory's hostname, origin string and Host. Nothing is built here: each factory builds its core from `coreSettings`
* once its own checks have passed too, so the byte factory checks its response-header selection before this and its
* signer after it, and a refused selection or signer builds no Agent.
*/
function connectionOf(options, address, { reportsUnreachable, headersOf }) {
	const { origin, tls, maxSockets } = options;
	const failures = failuresOf(options.failures);
	if (!isPositiveInteger(maxSockets)) throw failures.refusal(INVALID_MAX_SOCKETS);
	if (origin.scheme === "https" !== (tls !== null)) throw failures.refusal(SCHEME_MISMATCH);
	if (tls !== null && (typeof tls.rejectUnauthorized !== "boolean" || typeof tls.identity !== "string" || tls.identity === "")) throw failures.refusal(TLS_UNSTATED);
	const authorityHost = authorityHostOf(failures, origin.scheme, options.authority);
	if (typeof options.lookup !== "function") throw failures.refusal(LOOKUP_UNSTATED);
	const lookup = options.lookup(origin.host);
	if (lookup !== null && typeof lookup !== "function") throw failures.refusal(LOOKUP_UNANSWERED);
	const addressed = address(origin);
	const connectionHeaders = headersOf(options.headers);
	const requestHeaderNames = requestHeaderNamesOf(failures, options.requestHeaderNames, connectionHeaders);
	const unreachableEndpoint = reportsUnreachable ? `${new URL(endpointUrl(origin, "/", failures.refusal)).hostname}:${origin.port}` : null;
	const originServerName = origin.host.startsWith("[") || isIPv4(origin.host) ? "" : origin.host;
	return {
		address: addressed,
		authorityHost,
		connectionHeaders,
		requestHeaderNames,
		coreSettings: {
			tls,
			maxSockets,
			idleSocketMs: options.idleSocketMs,
			lookup,
			unreachableEndpoint,
			originServerName: authorityHost === void 0 ? void 0 : originServerName,
			failures
		}
	};
}
/**
* The refusals every request meets first, in this order: a closed transport, then a signal already aborted, either of
* them, since nothing was sent. It reads only the core's failures and whether it is closed, so a transport with no core,
* as the memory byte transport of `@libredb/provider-sdk/testing`, admits by the same rule.
*/
function admit(core, { signal, signalUntilSent }) {
	const { failures } = core;
	if (core.isClosed()) throw failures.failure("aborted", CLOSED);
	if (signal.aborted) throw asNeverSent(abortFailure(failures, signal));
	if (signalUntilSent?.aborted) throw asNeverSent(abortFailure(failures, signalUntilSent));
}
/**
* Writes one request on the core's Agent, once its socket slot is free. `prepare` runs inside the same try as the
* write, so whatever throws there or in node:http fails this request alone and frees its slot. `answered` is handed the
* answer, its status and the request that carried it once the answer's own errors are wired to the exchange.
*
* A 101 that announces an upgrade fails the request at once as a network failure and its socket is destroyed, on
* every transport. node:http hands a 101 that carries Connection: upgrade and an Upgrade header to the request's
* `upgrade` event, never to the response callback, so without the listener the request never settles: it holds its
* slot until its deadline and is reported as a timeout. Any other 101 reaches the response callback, where the byte
* transport, and the text transport built with `refusesUpgrade`, refuse it by its status.
*
* Bytes a server writes past the end of its answer fail nothing: the answer is whole. Where they are read before the
* answer's `end`, both runtimes raise the parser's error on the request with the answer already `complete` and destroy
* the socket (measured on Bun 1.5.0 and Node 24.24.0, on a Ceph Object Gateway that writes a second body after an
* error's, under the Content-Length of the first), so the `end` settles the request and the bytes are no part of
* another answer.
*
* Bytes that arrive after the `end` may be read as the next request's answer. The runtime's Agent destroys a free socket
* that receives any (Node from 24.17.0 and 26.3.1) and looks for unread ones as a request takes it (from 24.22.1 and
* 26.12.1), and Bun 1.5.0 does both. These checks are the runtime's own and best effort, a transport cannot rely on
* them, and none can tell bytes that arrive once the next request is written from its answer. So a request whose server
* is known to write such bytes is sent with `closesConnection`.
*/
function dispatch(core, pending, prepare, answered) {
	const { failures } = core;
	try {
		const { options, body, closesConnection } = prepare();
		let received;
		const outgoing = core.send({
			...options,
			agent: core.agent
		}, (answer) => {
			received = answer;
			pending.answered(answer);
			answer.on("error", pending.failWith);
			answered(answer, answer.statusCode ?? 0, outgoing);
		});
		pending.sent(outgoing, closesConnection);
		outgoing.on("error", (error) => {
			if (received?.complete !== true) pending.failWith(error);
		});
		outgoing.on("upgrade", (_answer, socket) => {
			socket.destroy();
			pending.fail(failures.failure("network", SWITCHED_PROTOCOLS));
		});
		if (pending.settled()) outgoing.destroy();
		else outgoing.end(body);
	} catch (error) {
		pending.failWith(error);
	}
}
/**
* The shared refusal's message for a 3xx answer to `requestUrl`, or null for any other status. The refusal reads a
* fetch-shaped status and Location, so the adapter hands it those two; the message names only the target's origin.
*/
function redirectRefusal(answer, status, requestUrl) {
	return redirectSentence(status, answer.headers.location ?? null, requestUrl);
}

export { CLOSED, HEADER_NAME, IDLE_SOCKET_MS, INVALID_MAX_RESPONSE_BYTES, LOOKUP_UNANSWERED, LOOKUP_UNSTATED, SIGNER_FAILED, SWITCHED_PROTOCOLS, abortFailure, admit, answeredHeaders, asNeverSent, checkedConnectionHeaders, checkedSigner, connectionOf, dispatch, encodingRefusal, endpointUrl, expandIPv6, failuresOf, hostEndpointAt, httpOrigin, isContentType, isPositiveInteger, isTextContentType, isTlsFailureCode, lowerCased, neverSent, onOrigin, optedIn, originHost, perRequestHeaders, readHostEndpoint, redirectRefusal, redirectSentence, responseHeaderNamesOf, retryAfterOf, signedHeaders, tlsConnectOptions, tlsIdentityOptions, tooLarge, transportCore, validateHost, validatePort };