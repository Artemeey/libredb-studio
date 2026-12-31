/**
 * The JSON values a console body is read into (vector-family spec 3.4).
 *
 * A number keeps the text it was typed as, so no integer ever passes through a JavaScript number on its way to
 * the wire: an integer literal, one with no fraction and no exponent whatever its size, is a `TaggedInt` holding
 * its digits, and any other number literal is a `TaggedFloat` holding its text. The two node classes are private
 * to this file and their instances are frozen; `taggedNumber` builds them from a number literal and nothing else
 * does, and the parser builds every object on `Object.create(null)`, so no JSON text can produce a tag:
 * `{"kind": "int", "digits": "42"}` is an object wherever it appears.
 */
declare class TaggedIntNode {
  private readonly brand;
  readonly digits: string;
  constructor(digits: string);
}
declare class TaggedFloatNode {
  private readonly brand;
  readonly text: string;
  constructor(text: string);
}
/** An integer literal, `-`? and digits, exactly as typed. */
export type TaggedInt = InstanceType<typeof TaggedIntNode>;
/** A number literal with a fraction or an exponent, its text kept. */
export type TaggedFloat = InstanceType<typeof TaggedFloatNode>;
export type TaggedJson = string | number | boolean | null | TaggedInt | TaggedFloat | readonly TaggedJson[] | TaggedObject;
/** A JSON object, always built on `Object.create(null)`. */
export interface TaggedObject {
  readonly [key: string]: TaggedJson;
}
/** The integer ranges a request field takes. */
export type IntRange = "int64" | "uint64" | "uint32" | "safe";
/** The tagged value of one JSON number literal; anything else is a programming error and throws. */
export declare function taggedNumber(literal: string): TaggedInt | TaggedFloat;
export declare function isTaggedInt(value: TaggedJson): value is TaggedInt;
export declare function isTaggedFloat(value: TaggedJson): value is TaggedFloat;
/** Whether the integer lies in the range, compared as BigInt so no digit is lost. */
export declare function checkIntRange(value: TaggedInt, range: IntRange): boolean;
/**
 * The JSON text of a value: a `TaggedInt` as its digits, for a caller that has checked its range; a `TaggedFloat`
 * as its typed text; a number Studio produced as its shortest decimal, `.0` added when integral; and a
 * non-finite number throws, because only a programming error produces one.
 */
export declare function toJsonText(value: TaggedJson): string;
export {};