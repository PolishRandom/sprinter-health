"""Summarize the public idle example using only the Python standard library."""
import csv
from pathlib import Path

with Path(__file__).with_name("idle.csv").open() as source:
    rows = [{k: float(v) for k, v in row.items()} for row in csv.DictReader(source)]
seconds = rows[-1]["elapsed_s"] - rows[0]["elapsed_s"]
rise = rows[-1]["coolant_c"] - rows[0]["coolant_c"]
print(f"{len(rows)} windows over {seconds:g} seconds")
print(f"Coolant change {rise:+g} C ({60 * rise / seconds:.2f} C/min)")
for label, values in [
    ("Mean RPM", [r["rpm_mean"] for r in rows]),
    ("Intake minus ambient (C)", [r["intake_c"] - r["ambient_c"] for r in rows]),
    ("MAP minus barometric pressure (kPa)", [r["map_kpa"] - r["baro_kpa"] for r in rows]),
]:
    print(f"{label} range {min(values):g} to {max(values):g}")
