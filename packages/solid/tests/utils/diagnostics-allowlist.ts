// Diagnostic codes accepted globally as informational, not errors.
//
// Adding to this list requires a justification describing the false-positive or
// informational status of the code, with reference to the Solid 2.0 diagnostics
// reference (.claude/skills/solidjs-2/references/diagnostics.md). The default is
// zero tolerance — this list is the only escape hatch and it should stay short.

export const GLOBALLY_ACCEPTED_DIAGNOSTICS = [] as const

export type AcceptedDiagnostic = (typeof GLOBALLY_ACCEPTED_DIAGNOSTICS)[number]
