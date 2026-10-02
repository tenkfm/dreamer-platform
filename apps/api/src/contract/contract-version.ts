/**
 * Version of the /v1 contract (openapi.yaml `info.version`), apart from the
 * package version: it moves only when the contract does, and iOS pins it.
 *   minor - something added (an endpoint, an optional field, an error code);
 *   patch - descriptions and examples only;
 *   major - never on /v1: a breaking change is a new endpoint under /v2.
 * CI refuses a changed contract without a higher version, and any breaking change.
 */
export const CONTRACT_VERSION = '1.6.0';
