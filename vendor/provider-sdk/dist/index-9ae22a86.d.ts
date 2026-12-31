import { RequestSigner } from "./byte-transport-98eccfff.js";
import { TransportConnectionOptions } from "./transport-core-81b81a24.js";
import "./manifest-types.generated-3e8c6b11.js";
/** Which way a request failed before any answer came back, for providers that classify by it. */
export type NetworkFailureKind = "refused" | "not-found" | "timed-out" | "reset" | "tls";
/**
 * The kind of network failure behind `error`, read from its code, or undefined when the runtime
 * named none of these. A deadline or a cancellation (`DOMException`) is not a network failure.
 * Providers classify by this rather than by the wording of `describeFetchFailure`: its "timed out"
 * means the connection never opened, which a message-based mapping would read as a slow query.
 */
export declare function networkFailureKind(error: unknown): NetworkFailureKind | undefined;
/**
 * The reason a request to `url` failed, as a sentence fragment a transport prefixes with its own
 * "<Engine> request failed: ". Falls back to the error's message, and its cause's, when the runtime
 * names no code it can read.
 */
export declare function describeFetchFailure(error: unknown, url: string): string;
/** A JSON object's text on its way, read by `jsonListReader`. Of a list alone, what is said of the object is the list's. */
export interface JsonListReader {
  /**
   * Takes the bytes that follow the ones before, and answers the elements that ended in them, in their order: as the
   * parser reads them.
   *
   * @throws What the parser throws, and a SyntaxError where the list is no JSON. Nothing more is read then.
   */
  take(part: Buffer): unknown[];
  /** The object up to its list, with an empty list there: a JSON text once the list began, null before that. */
  head(): string | null;
  /** The object with an empty list: a JSON text once it ended, null before that and of a text that is another. */
  end(): string | null;
  /** The bytes that came of the element that has not ended. It holds them, so the caller bounds them. */
  readonly unfinished: number;
  /** The bytes that came of the object without its elements. It holds them to the end, so the caller bounds them too. */
  readonly rest: number;
  /**
   * The places in their rows of the lists and objects that were answered as the text they came as. An element that is a
   * list is a row, and that is what becomes of its lists and objects where they have too many parts (`staysText`).
   */
  readonly textPlaces: ReadonlySet<number>;
}
/**
 * The reader of an object whose list is its first member `name`, ASCII and written without escapes, that is one. A list
 * that stands deeper is named by its path, the names of the objects around it before its own, and for a `name` of null
 * the text is the list itself.
 *
 * `parse` reads the text of a list of its elements, for a server whose numbers have to be rewritten before a parser
 * reads them. It keeps every list a list, with each of its items in its place: where the elements that ended in one part
 * take 1 MiB or more together, it finds an empty string in the place of a long one, and of a list or object that stays
 * text, which is set there once it answered.
 */
export declare function jsonListReader(name: string | readonly string[] | null, parse?: (text: string) => unknown): JsonListReader;
/**
 * A line in front of a bounded number of places, first come first served.
 *
 * It is for results that are read over several requests, or that hold a request while their rows wait. Such a result
 * takes a place before its first request and leaves it at its end, and there are as many places as sockets. So the one
 * that is being read never waits for a socket which the others hold, while they in turn wait for it to end.
 *
 * A transport has a line of its own for its sockets, but one request leaves it as soon as its body ended, and a request
 * enters it as it is written. A caller that must know when its turn comes, to state what is left of its time, enters
 * this one first.
 */
/** A place that somebody has. */
export interface Turn {
  /** Whether it had to wait for another one to leave. */
  readonly waited: boolean;
  /** Gives the place to the next in the line. Only the first call does anything. */
  leave(): void;
}
export interface Line {
  /** Answers once there is a place. Rejects with the signal's reason where that aborts first; no place is taken then. */
  enter(signal: AbortSignal): Promise<Turn>;
}
/**
 * @throws {RangeError} For `places` that is no whole number of at least one.
 */
export declare function createLine(places: number): Line;
/** The body of an answer that is read a part at a time. */
export interface AnswerParts {
  /**
   * The bytes that follow the ones read before, at least one, as many as the connection had, or null once the body
   * ended. It fails with what ended the request otherwise, as `request` would, and so does every call after that: at
   * once where this side stopped it, and after the bytes that had come where the connection failed, since the server's
   * last words may be in them. One call at a time: another one is refused while a call waits.
   */
  read(): Promise<Buffer | null>;
  /**
   * What is left of the body as one text, decoded as UTF-8, for an answer that has to be read whole, as an error is.
   * One of more than `maxBytes` fails as an answer past `maxResponseBytes` does.
   */
  rest(maxBytes: number): Promise<string>;
  /**
   * Lets go of the answer: no more of it is read, and its connection is closed where the body had not ended. Every
   * answer is closed or read to its end, since it holds one of the connection's sockets until then.
   */
  close(): void;
}
export interface SigV4Credentials {
  readonly accessKeyId: string;
  readonly secretAccessKey: string;
  /** Present with temporary credentials alone; sent as a header, unlike the secret key. */
  readonly sessionToken?: string;
}
interface SigV4SignerOptions {
  readonly credentials: SigV4Credentials;
  readonly region: string;
  /** The service's name in the credential scope. */
  readonly service: string;
  readonly clock: () => Date;
}
/**
 * The signer of one connection's requests on the text transport: Host, Content-Type and every `x-amz-*` header a
 * request carries are signed with its text.
 *
 * What it would sign wrongly it refuses with a TypeError, which ends that request before anything of it is sent, since
 * the service would blame the key: a path with a character outside `A-Z a-z 0-9 . _ ~ / -` or with an empty segment,
 * `.` or `..` in it, a query, and a body of the byte transport. An option left empty is a TypeError when the signer is
 * made, which names the option alone.
 */
export declare function sigV4Signer({ credentials, region, service, clock }: SigV4SignerOptions): RequestSigner;
export interface TextTransportOptions extends TransportConnectionOptions {
  /**
   * Off when absent: fail a 101 answer without Connection: upgrade and an Upgrade header as a network failure and
   * destroy its socket, rather than return it as an answer of status 101. A 101 that announces an upgrade fails that
   * way asked or not.
   */
  readonly refusesUpgrade?: boolean;
  /**
   * Off when absent: a deadline that fires while the request's socket is still connecting fails through
   * `failures.unreachable`, naming host, port and the wait, rather than as kind "timeout".
   */
  readonly reportsUnreachable?: boolean;
  /**
   * Absent: the request is sent unsigned. Checked when the transport is built, and called once per request just
   * before the write; the Host is then set explicitly, so the Host signed is the Host sent.
   */
  readonly signer?: RequestSigner;
  /** The content type a JSON `body` is sent under, application/json when absent; form fields keep their own type. */
  readonly jsonContentType?: JsonContentType;
}
/** The content types a text transport may send a JSON body under. */
export type JsonContentType = "application/json" | "application/x-amz-json-1.0" | "application/x-amz-json-1.1";
export interface TextRequest {
  readonly method: "GET" | "POST" | "DELETE";
  /** From endpointUrl(); a URL whose origin is not the connection's is refused. */
  readonly url: string;
  /** UTF-8 JSON text, already serialised. */
  readonly body?: string;
  /**
   * A text sent as written, UTF-8, under the content type stated with it, with its byte length; checked before any
   * socket. A request with a text body and a JSON body or form fields is refused, never sent with one dropped.
   */
  readonly textBody?: TextBody;
  /**
   * Form fields, serialised by the transport with URLSearchParams and sent under
   * `content-type: application/x-www-form-urlencoded` with its byte length; a request with both `body` and `form` is
   * refused before any socket, never sent with one of them dropped.
   */
  readonly form?: Readonly<Record<string, string>>;
  /**
   * Headers of this request alone, each named in the transport's `requestHeaderNames` in the same spelling, each value
   * visible ASCII or space and at most 8192 bytes; anything else is refused before any socket. Never kept for the next.
   */
  readonly headers?: Readonly<Record<string, string>>;
  /** Carries the caller's cancel and the deadline. */
  readonly signal: AbortSignal;
  /**
   * Stops the request as `signal` does, but only until it can be written: while it waits for one of the transport's
   * sockets, for its lookup, its connect and its TLS handshake. From then on it does nothing. `neverSent` is true of
   * the failure. For a request that its server carries out whoever still waits for the answer, as a write is: one that
   * was not sent never is, and what became of one that was is what its answer says.
   */
  readonly signalUntilSent?: AbortSignal;
  readonly maxResponseBytes: number;
  /**
   * Off when absent: close the connection once this request is answered, so the next one opens a new connection, which
   * costs it the TCP and TLS handshakes. For a request whose server is known to write bytes past the end of its answer,
   * which the next request on the connection would read as its own answer.
   */
  readonly closesConnection?: boolean;
}
/** A text request body and the content type it is sent under. */
export interface TextBody {
  /**
   * `text/` and a token subtype, then optionally `;` and parameters, every character visible ASCII or space, at most
   * 1024 bytes; the type word is lower-case `text` as written. Anything else is refused by its rule, never by its value.
   */
  readonly contentType: string;
  readonly text: string;
}
export interface TextResponse {
  readonly status: number;
  readonly contentType: string | null;
  /** The Retry-After header as received, cut to 64 characters; null when absent. */
  readonly retryAfter: string | null;
  readonly text: string;
}
/** The answer of a transport built with `responseHeaderNames`: the four members, and the headers it named. */
export interface TextResponseWithHeaders<Name extends string = string> extends TextResponse {
  /**
   * Every named header, lower-case: null when the answer did not carry it, "" when it carried an empty value, and a
   * repeated one its values joined with ", " in the order received. A frozen record; an unnamed header is never a key.
   */
  readonly headers: Readonly<Record<Name, string | null>>;
}
/** A request whose answer is read in parts: `TextRequest` without the cap of a whole answer. */
export type TextRequestInParts = Omit<TextRequest, "maxResponseBytes">;
/** The answer of `requestInParts`: what `request` answers, with the body in parts in the place of its text. */
export type TextAnswerInParts<Response extends TextResponse = TextResponse> = Omit<Response, "text"> & AnswerParts;
export interface TextTransport<Response extends TextResponse = TextResponse> {
  request(request: TextRequest): Promise<Response>;
  close(): void;
}
/** What `createTextTransport` answers: a text transport that also reads an answer in parts. */
export interface TextTransportWithParts<Response extends TextResponse = TextResponse> extends TextTransport<Response> {
  /**
   * `request` for an answer that may be large: it answers once the answer's headers came and passed the checks of
   * `request`, and the body is read from the connection as the caller asks for it. The request's signal holds until the
   * body ended or was closed.
   */
  requestInParts(request: TextRequestInParts): Promise<TextAnswerInParts<Response>>;
}
/**
 * One connection's text transport that answers the response headers `responseHeaderNames` lists: at most eight
 * lower-case tokens, none the transport reads or sets and none that carries a credential or a cookie, checked when it
 * is built and read once, so a list changed afterwards changes nothing. Every answer then carries `headers`.
 */
export declare function createTextTransport<const Name extends string>(options: TextTransportOptions & {
  readonly responseHeaderNames: readonly Name[];
}): TextTransportWithParts<TextResponseWithHeaders<Name>>;
/**
 * One connection's text transport: GET, POST and DELETE to a URL on the connection's origin, the answer decoded as
 * UTF-8.
 * Any other method is refused before any socket.
 * The constructor opens nothing; the first request opens the first socket.
 * Options typed as TextTransportOptions take this signature even when they hold `responseHeaderNames` at run time; the
 * answer then carries `headers` its type does not show, so a caller that reads headers names them in the call.
 */
export declare function createTextTransport(options: TextTransportOptions): TextTransportWithParts;
export {};