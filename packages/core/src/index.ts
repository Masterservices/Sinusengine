export { sample, sampleRange, TAU, wave } from "./signal.ts";
export type { SampleRange, SinusSignal, SinusWave } from "./signal.ts";
export { bound, canonicalize, compose, normalize, rms, transform } from "./operations.ts";
export type { NormalizeOptions, Transform } from "./operations.ts";
export { analyze } from "./analyze.ts";
export type { AnalyzeOptions } from "./analyze.ts";
export { deserialize, encodeCompact, FORMAT_VERSION, serialize } from "./format.ts";
export type { CompactOptions, CompactResult, PrecisionOptions } from "./format.ts";
export { decodeLegacyWaves, fromRadianSeries } from "./legacy.ts";
