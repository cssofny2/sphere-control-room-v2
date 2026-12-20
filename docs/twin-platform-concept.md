# Twin controlled measurement platform — concept correction (2026-12-19)

Status: **planned concept, Level 0 synthetic simulator only. Pre-results, $0
raised, no instrument exists or is connected.** Nothing in this document is a
measurement, a result, or a procurement commitment.

## Correction

The apparatus is **not a table** (not an optical table / tabletop setup). It is
a controlled measurement platform, duplicated as **two identical setups** —
identical spheres, hardware and enclosures:

- Seismic/vibration damping under each platform.
- Fully enclosed, **double Faraday-layered** enclosure for each setup.
- **Extremely high vacuum** chamber with thermal stability for each setup.
- Precise servo/motor/electronic positioning: each sphere can be placed
  anywhere it is programmed to go, under electronic control.
- **Synchronized exact-time measurements in a logical sequence** across the
  two setups.

## Why two identical setups

Earth motion changes each sphere's position moment to moment. A single setup
measured at different times cannot separate that continuous motion (and other
common-mode environmental change) from a position-associated difference. Two
identical setups measuring at the same exact times, in a logical sequence,
are the proposed solution: common-mode terms are shared, and only the
programmed position difference differs between the pair.

## Canonical sphere (unchanged)

Thin hollow copper sphere, **4 in (101.6 mm) OD, 1.5875 mm (1/16 in) wall**,
expected breathing mode **near ~21 kHz — an estimate; the exact frequency is
still open** pending modal survey (FEA + measured mode shapes).

## Planned simulator defaults (Mike-approved, 2026-12-19)

All values below are **planned/simulated, not measured**. Pre-results, $0
raised, no instrument exists or is connected.

| Item | Planned default |
|---|---|
| A/B separation | **0.40 m pilot default**; pilot options **0.2 / 0.4 / 0.8 m** |
| Vacuum (each platform) | **1×10⁻⁷ mbar target** |
| Drive | **Electrostatic** |
| Positioning | **Piezo servo, ≤1 µm repeatability target** |
| DAQ / clock | **250 kS/s, common clock, GPSDO-disciplined** |
| Sequence | **ABBA**, synchronized exact-time |
| Thermal | **Halt on thermal-gradient limit** (limit unset) |
| SESOI δ | **Unset — gated**; no confirmatory claim until set after qualification/power analysis |
| Budget | **Re-cost after design freeze** (see below) |

### Frozen vs qualification-gated

- **Frozen:** twin identical enclosed platforms (not a table); 4 in
  (101.6 mm) OD, 1.5875 mm wall thin hollow copper spheres at ~21 kHz
  estimate; A/B pilot default 0.40 m (0.2 / 0.4 / 0.8 m options); ABBA
  sequence, electrostatic drive and 250 kS/s common-clock GPSDO DAQ as
  planned defaults.
- **Qualification-gated:** exact resonance frequency (modal survey
  pending); 1×10⁻⁷ mbar vacuum attainment; piezo servo ≤1 µm
  repeatability; thermal-gradient halt limit; δ (SESOI) — unset; budget
  re-cost after design freeze. None of these is measured or claimed.

## Simulator representation

The simulator still has one underlying chamber/stage state; the twin-platform
indicators (vacuum, double Faraday, damping, thermal, sync clock, sequence)
are derived from that state and labelled **simulated/planned**. A true
dual-state model (independent per-platform state, synchronized acquisition
timestamps, sequence scheduler) is future work and must not be implied by the
current UI. The LOC-1 protocol workspace defaults to the 0.40 m A/B pilot separation
(0.2 / 0.4 / 0.8 m options, planned/simulated); adopting the twin platform
for a real run requires a protocol amendment before any data taking.

## Budget — re-costing after design freeze

The twin design is written in as the design. It is **not constrained by the
earlier $10k readiness / $50k staged frame** ($0 raised), and that frame must
not block or shrink the design. Duplicating the full setup (second chamber,
second double-Faraday enclosure, second vacuum/thermal/servo chain, second
sphere and readout hardware, plus synchronization) will change the cost.
**Re-costing happens after design freeze, when the design is complete, and
staged funding will be revised accordingly.** No spend is authorized by this
document.
