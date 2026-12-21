export const LOC1_SCHEMA_ID = 'SPHERE-LOC1-provisional';
export const LOC1_SCHEMA_VERSION = '0.1';

/**
 * Legacy ppb denominator: the ~21 kHz planning estimate for the frozen
 * geometry (modal survey pending). normalized_contrast_ppb is a legacy
 * provisional-schema field; the LOC-1A confirmatory estimand is log-ppb,
 * lambda = 1e9 ln(rB/rA), which needs no reference-frequency denominator.
 */
export const LEGACY_REFERENCE_HZ = 21000;

export const LOC1_FIELDS = [
  'record_id',
  'run_id',
  'monotonic_time_s',
  'utc_timestamp',
  'artifact_id',
  'artifact_role',
  'physical_position',
  'placement_sequence',
  'placement_iteration',
  'orientation_deg',
  'chamber_temperature_C',
  'temperature_gradient_K_per_m',
  'atmospheric_pressure_Pa',
  'time_since_placement_s',
  'reference_frequency_hz',
  'measured_frequency_hz',
  'baseline_ratio',
  'normalized_contrast_ppb',
  'standard_uncertainty_ppb',
  'clock_locked',
  'acquisition_status',
  'configuration_hash',
  'data_origin',
  'software_version',
  'notes',
] as const;

export type Loc1Field = typeof LOC1_FIELDS[number];
export type Loc1Record = Record<Loc1Field, string | number | boolean | null>;

const finite = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

/** Project legacy simulator measurements without inventing LOC-1 physical measurements. */
export function toLoc1Record(record: Record<string, any>, index: number, configurationHash: string): Loc1Record {
  const contract = record.contract || {};
  const settings = contract.settings || {};
  const f0 = finite(record.resonance);
  const shift = finite(record.resonanceShift);
  const timestamp = typeof record.timestamp === 'string' && !Number.isNaN(Date.parse(record.timestamp))
    ? new Date(record.timestamp).toISOString()
    : null;
  const coordinates = [finite(record.x), finite(record.y), finite(record.z)];
  const xyzAvailable = coordinates.every(value => value !== null);
  return {
    record_id: typeof record.id === 'string' ? record.id : `record-${index + 1}`,
    run_id: typeof record.runId === 'string' ? record.runId : null,
    monotonic_time_s: finite(contract.simulationTime) ?? finite(record.simulationTime) ?? null,
    utc_timestamp: timestamp,
    artifact_id: null,
    artifact_role: null,
    physical_position: xyzAvailable ? 'LEGACY_XYZ_MM' : null,
    placement_sequence: finite(record.sequence),
    placement_iteration: finite(record.repeatIndex),
    orientation_deg: null,
    chamber_temperature_C: finite(record.temp),
    temperature_gradient_K_per_m: null,
    atmospheric_pressure_Pa: finite(record.pressure) === null ? null : Number((Number(record.pressure) * 133.322368).toFixed(6)),
    time_since_placement_s: null,
    reference_frequency_hz: null,
    measured_frequency_hz: f0,
    baseline_ratio: null,
    normalized_contrast_ppb: shift === null ? null : Number((shift / LEGACY_REFERENCE_HZ * 1e9).toFixed(6)),
    standard_uncertainty_ppb: finite(record.uncertaintyHz) === null ? null : Number((Number(record.uncertaintyHz) / LEGACY_REFERENCE_HZ * 1e9).toFixed(6)),
    clock_locked: typeof record.clockLocked === 'boolean' ? record.clockLocked : null,
    acquisition_status: record.valid === false || record.excluded ? 'INVALID' : 'SIMULATED',
    configuration_hash: configurationHash || null,
    data_origin: record.dataOrigin === 'imported' ? 'IMPORTED' : 'SYNTHETIC',
    software_version: typeof record.modelVersion === 'string' ? record.modelVersion : null,
    notes: typeof record.note === 'string' ? record.note : null,
  };
}

export const WHITEPAPER_VERSION = '2.3.1';
export const WHITEPAPER_DATE = '2026-12-20';
export const WHITEPAPER_URL = 'https://spheredesci.org/whitepaper/';
export const WHITEPAPER_DOI = '10.5281/zenodo.25469288';

export const WHITEPAPER_SCHEMA_ID = 'SPHERE-WP-v2.3.1-export';
export const WHITEPAPER_SCHEMA_VERSION = '2.3.1';

/** Minimum CSV/JSON export fields specified in Whitepaper v2.3.1 Section 3.4. */
export const WHITEPAPER_EXPORT_FIELDS = [
  'experiment_id',
  'run_id',
  'artifact_id',
  'coded_position',
  'timestamp_utc',
  'monotonic_time',
  'instrument_id',
  'calibration_id',
  'acquisition_configuration_hash',
  'frequency_hz',
  'frequency_standard_uncertainty_hz',
  'reference_frequency_hz',
  'frequency_ratio',
  'temperature_K',
  'pressure_Pa',
  'drive_amplitude',
  'clock_lock_status',
  'external_reference_status',
  'quality_flags',
  'raw_record_hash',
  'analysis_version',
] as const;

export type WhitepaperExportField = typeof WHITEPAPER_EXPORT_FIELDS[number];
export type WhitepaperExportRecord = Record<WhitepaperExportField, string | number | boolean | null>;

export function toLoc1Csv(rows: readonly Loc1Record[]): string {
  const quote = (value: string | number | boolean | null): string => {
    const raw = value === null ? '' : String(value);
    const text = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
    return `"${text.replace(/"/g, '""')}"`;
  };
  return [LOC1_FIELDS.map(quote).join(','), ...rows.map(row => LOC1_FIELDS.map(field => quote(row[field])).join(','))].join('\n');
}

/** Map a simulator record to the Whitepaper v2.3.1 Section 3.4 minimum export schema without fabricating unmeasured values. */
export function toWhitepaperRecord(
  record: Record<string, any>,
  index: number,
  configurationHash: string,
  rawRecordHash: string | null = null,
  experimentId = 'SPHERE-SIM-LOC1'
): WhitepaperExportRecord {
  const contract = record.contract || {};
  const f0 = finite(record.resonance);
  const fRef = finite(record.referenceFrequencyHz);
  const tempC = finite(record.temp);
  const pressureTorr = finite(record.pressure);
  const timestamp = typeof record.timestamp === 'string' && !Number.isNaN(Date.parse(record.timestamp))
    ? new Date(record.timestamp).toISOString()
    : null;
  const flags: string[] = [];
  if (record.dataOrigin !== 'imported') flags.push('synthetic');
  if (record.valid === false || record.excluded) flags.push('invalid');
  if (record.fit && record.fit.ok === false) flags.push('fit_failed');
  if (record.clockLocked === false) flags.push('clock_unlocked');
  if (record.clockHoldover === true) flags.push('clock_holdover');

  const clockLockStatus = record.clockLocked === true
    ? (record.clockHoldover === true ? 'HOLDOVER' : 'LOCKED')
    : record.clockLocked === false ? 'UNLOCKED' : 'UNKNOWN';
  const externalRefStatus = record.clockHoldover === true
    ? 'HOLDOVER_1PPS_LOST'
    : record.externalRef === true
      ? 'DISCIPLINED_1PPS'
      : record.externalRef === false
        ? 'FREE_RUNNING'
        : 'UNREPORTED';

  return {
    experiment_id: typeof record.experimentId === 'string' ? record.experimentId : experimentId,
    run_id: typeof record.runId === 'string' ? record.runId : `run-${index + 1}`,
    artifact_id: typeof record.artifactId === 'string' ? record.artifactId : null,
    coded_position: typeof record.codedPosition === 'string' ? record.codedPosition : null,
    timestamp_utc: timestamp,
    monotonic_time: finite(contract.simulationTime) ?? finite(record.simulationTime) ?? null,
    instrument_id: typeof record.instrumentId === 'string' ? record.instrumentId : 'KEYSIGHT-E5080B-SIM',
    calibration_id: typeof record.calibrationId === 'string' ? record.calibrationId : null,
    acquisition_configuration_hash: configurationHash || null,
    frequency_hz: f0,
    frequency_standard_uncertainty_hz: finite(record.uncertaintyHz),
    reference_frequency_hz: fRef,
    frequency_ratio: f0 !== null && fRef !== null && fRef > 0 ? Number((f0 / fRef).toFixed(12)) : null,
    temperature_K: tempC === null ? null : Number((tempC + 273.15).toFixed(4)),
    pressure_Pa: pressureTorr === null ? null : Number((pressureTorr * 133.322368).toFixed(6)),
    drive_amplitude: finite(record.driveAmplitude),
    clock_lock_status: clockLockStatus,
    external_reference_status: externalRefStatus,
    quality_flags: flags.join(';'),
    raw_record_hash: rawRecordHash,
    analysis_version: typeof record.modelVersion === 'string' ? record.modelVersion : 'sphere-teaching-model-v2',
  };
}

export function toWhitepaperCsv(rows: readonly WhitepaperExportRecord[]): string {
  const quote = (value: string | number | boolean | null): string => {
    const raw = value === null ? '' : String(value);
    const text = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
    return `"${text.replace(/"/g, '""')}"`;
  };
  return [
    WHITEPAPER_EXPORT_FIELDS.map(quote).join(','),
    ...rows.map(row => WHITEPAPER_EXPORT_FIELDS.map(field => quote(row[field])).join(',')),
  ].join('\n');
}

