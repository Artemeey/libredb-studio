/**
 * `@libredb/provider-sdk/net`: the requests a provider dials HTTP with, text and bytes, under the rules Studio's own
 * HTTP providers dial under.
 *
 * - The origin builder and the endpoint joiner (`httpOrigin`, `validateHost`, `validatePort`, `endpointUrl`,
 *   `originHost`): a host and a port validated before any URL exists, and a URL checked against them before it is
 *   handed back, every refusal built by the caller's own `refusal` and never repeating the value.
 * - `onOrigin` and `expandIPv6`: whether a URL sits on an origin, one IPv6 address in any spelling.
 * - `readHostEndpoint` and `hostEndpointAt`: the endpoint URL a connection's host holds where its engine states one
 *   (`connection.hostEndpoint`), read by the one reader Studio's open check reads it with, and the same URL at another
 *   host and port, such as an SSH tunnel's local end.
 * - `redirectSentence`: the refusal of a 3xx answer, naming only the target's origin.
 * - The failure wording (`describeFetchFailure`, `networkFailureKind`, `isTlsFailureCode`): why a request never got an
 *   answer, read from the runtime's own error.
 * - `createTextTransport`: the request itself, GET, POST and DELETE to a URL on the connection's origin on an Agent of
 *   its own, every socket dialled through the lookup the caller's `lookup` source answers (a package passes its call's
 *   socket egress service), every refusal and failure built by the caller's `failures`, and an https origin's
 *   verification and identity stated in `tls`, never defaulted. A request carries a JSON body, form fields or a text
 *   body under the `text/*` content type it states, and the answer carries the response headers the caller named when
 *   it built the transport, and no other. Its `requestInParts` hands the body over as the caller reads it, for an
 *   answer that may be large. Its measured rules are written in text-transport.ts.
 * - `jsonListReader`: such a body read where it is one JSON object with the rows in a list, the rows as they end, a large
 *   one with few copies of it, and the rest of the object apart from them.
 * - `createLine`: places for results that are read over several requests, so the one being read never waits for a socket
 *   that those behind it hold.
 * - `createByteTransport`: the byte request, GET and HEAD to an exact request target on the connection's origin, under
 *   the same lookup, failures and TLS options, for a provider that reads stored objects. It sends PUT and
 *   POST, each with a body of bytes, and DELETE only where it was built with them in `writeMethods`. A Range is one of the request
 *   headers the transport was built with, the answer's bytes are counted to `maxResponseBytes` or cut at `truncateAt`,
 *   a signer is called once per request at send time with the Host it sends, and the answer carries the response
 *   headers its selection names. Its measured rules are written in byte-transport.ts.
 * - `tlsConnectOptions`: the stated TLS under node:tls's own names, for a plain `tls.connect` as well; its name half,
 *   `tlsIdentityOptions`, for a driver that takes its own trust and needs only the name the certificate is checked
 *   against.
 * - `neverSent`: whether a request that its signal stopped never left this process, so that its server did
 *   nothing for it.
 * - `sigV4Signer`: the text transport's signer for a service that takes AWS Signature Version 4, over the keys, the
 *   region and the service the package passes (`SigV4Credentials`), and nothing read from the environment.
 * - `IDLE_SOCKET_MS`: how long a pooled socket may sit idle before the transport closes it.
 * - `TransportConnectionOptions`: what every transport of a connection is built with, which both transports' options
 *   extend, so a package can name it. Its `authority` states the host and port a server behind a tunnel knows itself by
 *   (`TransportAuthority`), which is then the Host of every request and changes nothing else.
 *
 * The kit (kit.ts) follows: the two names Studio's node transport binds beside the transports, which a package needs
 * neither of.
 * Studio's SSL / TLS mode mapping is not exported here, so no package takes a mode's default verification by import.
 *
 * It opens sockets through node:http and node:https at run time, so no browser bundle imports it.
 */
import { HostEndpointScheme } from "../manifest-types.generated-3e8c6b11.js";
import { HostEndpoint, HttpOrigin, HttpScheme, IDLE_SOCKET_MS, LookupSource, RedirectDetail, ResponseHeader, TlsConnectOptions, TlsMaterial, TransportAuthority, TransportConnectionOptions, TransportFailureDetail, TransportFailureKind, TransportFailures, endpointUrl, expandIPv6, hostEndpointAt, httpOrigin, isTlsFailureCode, neverSent, onOrigin, optedIn, originHost, readHostEndpoint, redirectSentence, tlsConnectOptions, tlsIdentityOptions, validateHost, validatePort } from "../transport-core-81b81a24.js";
import { ByteRequest, ByteRequestBody, ByteRequestTarget, ByteResponse, ByteTransport, ByteTransportOptions, ByteWriteMethod, RequestSigner, ResponseHeaderSelection, SigningInput, createByteTransport, selectedHeaders } from "../byte-transport-98eccfff.js";
import { AnswerParts, JsonContentType, JsonListReader, Line, NetworkFailureKind, SigV4Credentials, TextAnswerInParts, TextBody, TextRequest, TextRequestInParts, TextResponse, TextResponseWithHeaders, TextTransport, TextTransportOptions, TextTransportWithParts, Turn, createLine, createTextTransport, describeFetchFailure, jsonListReader, networkFailureKind, sigV4Signer } from "../index-9ae22a86.js";
export { type AnswerParts, type ByteRequest, type ByteRequestBody, type ByteRequestTarget, type ByteResponse, type ByteTransport, type ByteTransportOptions, type ByteWriteMethod, type HostEndpoint, type HostEndpointScheme, type HttpOrigin, type HttpScheme, IDLE_SOCKET_MS, type JsonContentType, type JsonListReader, type Line, type LookupSource, type NetworkFailureKind, type RedirectDetail, type RequestSigner, type ResponseHeader, type ResponseHeaderSelection, type SigV4Credentials, type SigningInput, type TextAnswerInParts, type TextBody, type TextRequest, type TextRequestInParts, type TextResponse, type TextResponseWithHeaders, type TextTransport, type TextTransportOptions, type TextTransportWithParts, type TlsConnectOptions, type TlsMaterial, type TransportAuthority, type TransportConnectionOptions, type TransportFailureDetail, type TransportFailureKind, type TransportFailures, type Turn, createByteTransport, createLine, createTextTransport, describeFetchFailure, endpointUrl, expandIPv6, hostEndpointAt, httpOrigin, isTlsFailureCode, jsonListReader, networkFailureKind, neverSent, onOrigin, optedIn, originHost, readHostEndpoint, redirectSentence, selectedHeaders, sigV4Signer, tlsConnectOptions, tlsIdentityOptions, validateHost, validatePort };