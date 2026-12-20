# Sprinter Health

A read-only OBD-II data logger for an ESP32-S3 Super Mini and a Wi-Fi ELM327 adapter.
It saves measurements in flash while driving and sends queued rows to your own Google Sheet when parked.

Based on [van-logger](https://github.com/rene-o/van-logger) under the [MIT license](LICENSE).
This edition focuses on the OBD logger. It includes a small example from a Sprinter W906 with an OM646 engine.

## Try it without hardware

Run `python3 examples/analyze.py` from the project root. No third-party packages are needed.
The [eight example rows](examples/idle.csv) are from one stationary warm-up recorded with firmware 0.2.1.
Elapsed seconds start at the first engine-running row and use changes in ECU runtime.
The last window is partial. These are summary readings, not individual engine cycles.

| Observation | Interpretation |
| --- | --- |
| Coolant rose from 38 to 51 °C in 406 seconds | About 1.92 °C/min over this interval. The session ended before full warm-up. |
| Window averages ranged from 849.9 to 850.2 rpm | The averages are close. They cannot establish smoothness within each window. |
| Intake air was 58–59 °C above ambient | Check the raw PID and compare against another reader after an overnight cooldown. The cause is unresolved. |
| MAP minus barometric pressure was 0–1 kPa | Stationary data cannot evaluate boost under load. |
| Reported stored code count was zero | Limited to the responding ECU and the observed period. |

The example vehicle has a modified EGR system and no DPF. Do not use this sample as a reference range for other vehicles.
For trend analysis, compare similar starting temperatures, engine loads and speeds across multiple sessions.
Record maintenance changes separately. Treat missing values as unavailable.

## Build and configure

1. Install Arduino CLI and Espressif ESP32 core 3.3.11. With the Espressif Arduino board index configured, run
   `arduino-cli core install esp32:esp32@3.3.11` and `bash tools/build.sh obd_logger`.
   Use the ESP32-S3 4 MB default partition layout specified in tools/boards.sh.
2. Follow the header of [Code.gs](apps-script/Code.gs) to deploy the receiver from a private Google Sheet.
   Set a long random TOKEN in Script Properties. Keep the deployment URL and token private.
3. For first installation use USB with the same board options. For an existing compatible logger,
   while parked with stable power and an empty queue, use its local update page with only
   `build/obd_logger/obd_logger.ino.bin`. Never upload a merged flash image via OTA.
4. Read the generated login details over USB serial at 115200 baud. Join the board setup hotspot
   and open http://192.168.4.1 on a trusted network. Enter your own receiver settings,
   scanner network and primary internet network. Optionally add a separate 2.4 GHz phone hotspot.
5. Check the local status page and confirm receipt of a parked reading in your sheet.
   When parked the primary Wi-Fi gets up to 15 seconds before fallback. A connected router
   with no upstream internet does not trigger fallback. Pending rows wait for another upload.

## Firmware notes

- **0.3.1** adds optional backup Wi-Fi and preserves existing settings.
- **0.3.0** repairs status JSON and adds 15-second windows in the first minute after ECU connection,
  then minute summaries. Includes RPM minimum, population standard deviation and sample count.
  Estimated gauge pressure uses mean MAP minus the last barometric reading in the same window.
  A trip ID identifies a connection session. A disconnect can split a drive.
  Unconfirmed uploads retry. Deduplicate by device and row_id. Format the fw column as plain text
  in Sheets to avoid automatic date conversion.

## Tests and privacy

Run `python3 tools/test-obd.py` with g++ and free loopback ports 35000 and 18190.
Run `g++ tools/test-internet.cpp -o check-wifi && ./check-wifi` to test network selection.
These are host tests. Verify on a bench before deploying changes to a vehicle.
See [security and contribution guidance](SECURITY.md) before sharing data or code.

## Desktop and phone dashboard

Download the repository ZIP, extract it and open `dashboard/index.html` in a browser.
For phone access, serve the dashboard folder on a trusted private web server.
The bundled example uses the eight rows from examples/idle.csv with relative times.
Select a signal and move the slider to inspect each measurement.
To explore your own readings, use **Import CSV** and select a comma-separated OBD tab export.
The file stays in browser memory until reload. There is no automatic Sheets connection.
Never replace the public sample with a private export or commit personal dashboard settings.

## Acoustic idle comparison

Use Python 3 with NumPy and FFmpeg. Run `python3 tools/idle-audio.py recording.mp4 results.csv`
in a private working environment. The output must be a new file. Keep recordings and individual windows private.
The script downmixes at 44.1 kHz and takes mean absolute amplitudes over 21 samples.
Each two-second Hann window advances by one second. A pulse from 20–40 Hz is retained if
it leads the 10–140 Hz envelope spectrum and exceeds its median power by at least 12 dB.
This heuristic targets ordinary four-cylinder idle, so it can exclude unusual speeds and transients.
A four-stroke four-cylinder engine has two firing opportunities per revolution. Multiplying
a presumed firing frequency by 30 gives an approximate rpm. Harmonics and accessories can mislead.

In one moving-phone example, 30 of 40 overlapping windows qualified. Median pulse was 28.33 Hz,
about 850 rpm, consistent with two stationary OBD window means around 850 rpm.
The recordings were not time-aligned. These are comparison values, not a diagnosis or
a validated threshold. Prefer fixed microphone position and matched engine temperature for repeat sessions.

### Comparing sessions

Open **Compare engine sessions** after importing an OBD CSV. The dashboard computes
paired intake minus ambient differences and pools RPM variation using sample counts,
window means and population deviations. Rounded input makes the result approximate.
The example uses maf_gs in the dashboard for the maf_g_s CSV column.

Across two stationary sessions, ten paired temperature readings differed by 58–59 °C.
Verify the intake channel independently before attributing this to a component.
The audio median remained approximately 850 rpm after excluding windows containing
decoded samples at or above full scale. This does not exclude compression artifacts.
