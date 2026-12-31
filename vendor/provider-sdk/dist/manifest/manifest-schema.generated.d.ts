/**
 * The schema file's text, line for line: its UTF-8 bytes are the file's, so `compileManifestValidator` admits them by
 * `MANIFEST_SCHEMA_SHA256`. A host that bundles its code reads the schema's bytes here, since a bundler parses an
 * import of the JSON file into an object whose serialisation is not the file's bytes.
 */
export declare const MANIFEST_SCHEMA_TEXT: string;