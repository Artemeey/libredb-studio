import "./manifest/absent-readings.js";
import { ComposedAgentRequestForm, ComposedAgentRequestObjectForm } from "./manifest/compose.js";
import "./manifest/digests.js";
import { AgentRequestForm } from "./manifest-types.generated-3e8c6b11.js";
import "./validate-259dbedc.js";
/** A refusal of a request: the declared code, and the declared sentence as the message. */
export interface DeclaredRequestRefusal {
  readonly code: string;
  readonly message: string;
}
/**
 * The refusal an agent's request `text` in a data-declared language meets under `form`, or null where the form admits
 * it: under a text form, its bound and a blank text alone, the same blank rule as an object form's. Never throws on any
 * text, and never quotes it.
 */
export declare function admitDeclaredRequest(form: AgentRequestForm | ComposedAgentRequestForm, text: string): DeclaredRequestRefusal | null;
/**
 * The repair identity of an admitted request `text` under `form`: the JSON text of one object holding the request's
 * keys in the order of the form's `keys`, each written key with its value as JSON reads it, and each absent key whose
 * integer rule for the request (a common check, or a check of the read its selector names) states a default with that
 * default, read from the composed form (./compose.ts), whose rules hold null where they state none. So one read written with its keys in another order or another spacing, with a default written out or left
 * out, or with a number spelled `5.0` or `-0`, has one identity. Null for a request the form refuses, which its caller
 * identifies by its text. Total over any text, as the admission is.
 */
export declare function declaredRequestIdentity(form: ComposedAgentRequestObjectForm, text: string): string | null;