/**
 * The bounds the XML reader works inside: six numbers, every one the caller's, passed on every call.
 * The SDK holds no default and no recommended value, since how deep, how many and how long a document may be is a fact
 * of the service that answers it, which only the provider knows.
 */
export interface XmlBounds {
  /** Deepest element nesting; the root is at depth 1. Checked as an element opens, after `maxElements`. */
  readonly maxDepth: number;
  /** Elements in one document, counted as each opens. */
  readonly maxElements: number;
  /** Attributes on one element, `xmlns` and `xmlns:` declarations included. */
  readonly maxAttributes: number;
  /** Characters in one name: an element name, an attribute name or an end tag name, a prefix included. */
  readonly maxNameLength: number;
  /**
   * UTF-16 code units of one element's own character data, after entities resolve, CDATA sections included and summed
   * across its children. Only text the reader holds is counted: the text of an element a walk passes is neither held
   * nor counted.
   */
  readonly maxTextLength: number;
  /** UTF-16 code units of one attribute value as written, before entities resolve. */
  readonly maxAttributeLength: number;
}
/** One element, with its attributes and its own character data. */
export interface XmlElement {
  /** The name as written: a "prefix:" is KEPT, never resolved. */
  readonly name: string;
  /** Attribute names as written, prefixed ones included; values with entities resolved. */
  readonly attributes: Readonly<Record<string, string>>;
  readonly children: readonly XmlElement[];
  /** Character data of this element alone, CDATA included, entities resolved, whitespace kept. */
  readonly text: string;
  /**
   * Where each child sits in `text`, in document order: for the child at an index, how much of `text` came before it.
   * `xmlTextPieces` cuts `text` at these, so the element can be read, as a consumer reads it, in the order it was
   * written.
   */
  readonly childOffsets: readonly number[];
}
/** An element's own text cut where its children sit: one piece before each child and one after the last. */
export declare function xmlTextPieces(element: XmlElement): string[];
export type XmlRefusal = "doctype" | "entity-declaration" | "entity" | "comment" | "processing-instruction" | "markup" | "malformed" | "two-roots" | "trailing-content" | "character" | "too-deep" | "too-many-elements" | "too-many-attributes" | "name-too-long" | "text-too-long" | "attribute-too-long";
export type XmlReadResult = {
  readonly ok: true;
  readonly root: XmlElement;
} | {
  readonly ok: false;
  readonly reason: XmlRefusal;
};
export type XmlWalkResult = {
  readonly ok: true;
} | {
  readonly ok: false;
  readonly reason: XmlRefusal;
};
/**
 * What a walk asks of its caller.
 *
 * `open` is offered each element that opens outside a kept one, with its attributes and its depth (the root is at
 * depth 1), and answers `"keep"` or `"pass"`. A kept element is assembled whole, its children and its text included,
 * and handed to `kept` frozen at its end tag; nothing inside it is offered to `open`. A passed element's text is
 * neither held nor counted against `maxTextLength`, and its children are offered in turn.
 */
export interface XmlVisitor {
  open(name: string, attributes: Readonly<Record<string, string>>, depth: number): "keep" | "pass";
  kept(element: XmlElement): void;
}
/**
 * Walk a document, handing the visitor each element it keeps (`XmlVisitor`).
 *
 * The bounds are read once and checked before any byte is read. The document is scanned to its end whatever the
 * visitor answers, so a result that is `ok` always means the whole document was well-formed under the reader's rules.
 *
 * @throws {TypeError} For bounds `checkedBounds` refuses, or an answer of `open` that is neither `"keep"` nor `"pass"`.
 * Any error the visitor throws leaves as itself.
 */
export declare function walkXml(bytes: Uint8Array, bounds: XmlBounds, visitor: XmlVisitor): XmlWalkResult;
/**
 * Read a whole document as a tree: a walk that keeps the root.
 *
 * @throws {TypeError} For bounds `checkedBounds` refuses; an error thrown while the caller's bounds are read leaves as
 * itself.
 */
export declare function readXml(bytes: Uint8Array, bounds: XmlBounds): XmlReadResult;