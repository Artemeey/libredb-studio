import { ConsoleData, EngineDeclaration, StatementLanguageData } from "../manifest-types.generated-3e8c6b11.js";
/**
 * The canonical text of `grammar`.
 *
 * @throws {Error} Naming the type, for a value that is no JSON value: `undefined`, a function, a symbol, a bigint or a
 * number that is not finite, anywhere in the grammar.
 */
export declare function canonicalGrammarText(grammar: unknown): string;
/** The SHA-256 of `grammar`'s canonical text, 64 lower-case hex characters. */
export declare function grammarSha256(grammar: unknown): string;
/**
 * The canonical text of `data`.
 *
 * @throws {Error} Naming the type, for a value that is no JSON value anywhere in the data.
 */
export declare function canonicalLanguageDataText(data: NonNullable<StatementLanguageData>): string;
/** The SHA-256 of `data`'s canonical text, 64 lower-case hex characters. */
export declare function languageDataSha256(data: NonNullable<StatementLanguageData>): string;
/**
 * The members of an engine declaration its language digest reads: its statement language data, left out where it
 * states none, and its console.
 */
export interface DigestedEngine {
  readonly statementLanguageData?: StatementLanguageData;
  readonly editor: {
    readonly language: {
      readonly consoleData?: ConsoleData;
    };
  };
}
/**
 * The members of an engine declaration its two digests read: its SQL text, left out where it states none, its language
 * data and its console.
 */
export interface DigestedDeclaration extends DigestedEngine {
  readonly sqlText?: EngineDeclaration["sqlText"];
}
/**
 * The language digest of `engine`, the one a register row's `languageSha256` is compared with: null where it leaves
 * its statement language data out; the digest of the data alone where it states no console as data, so every digest
 * of such an engine is the data's own (`languageDataSha256`); else the SHA-256 of the canonical text of
 * `{ statementLanguageData, consoleData }`, both members as the declaration states them.
 *
 * @throws {Error} Naming the type, for a value that is no JSON value anywhere in either member.
 */
export declare function engineLanguageSha256(engine: DigestedEngine): string | null;
/**
 * The two digests of one validated engine declaration, in a register row's member names: `grammarSha256`, the digest
 * of its `sqlText.grammar`, null where it leaves its `sqlText` out; and `languageSha256`, `engineLanguageSha256` of the
 * declaration, null where it leaves its statement language data out.
 *
 * @throws {Error} Naming the type, for a value that is no JSON value anywhere in a digested member.
 */
export declare function engineDigests(engine: DigestedDeclaration): {
  readonly grammarSha256: string | null;
  readonly languageSha256: string | null;
};