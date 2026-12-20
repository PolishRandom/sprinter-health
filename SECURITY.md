# Security and publication

Use only a trusted, isolated network for setup and OTA. The logger serves HTTP with Basic authentication.
Local settings contain secrets and flash is not a secure vault. Keep the board physically secured.
Do not forward ports, expose the logger to the internet or share configuration screenshots.
Rotate credentials if exposed. Keep the Sheet private. The Apps Script endpoint accepts public requests
and checks a shared token, so keep that token unique and monitor usage.

Keep OBD commands read-only. Retain the command allowlist, board layout and offline queue.
Review changes and run both host tests before release. Never flash during a drive.

Publish source and reviewed summaries only. Start from an explicit list of permitted files and review
the entire staged diff, including commit metadata. Never commit credentials, private URLs, deployment IDs,
network names, hardware addresses, VINs, precise dates, locations, odometer readings, raw logs or binaries.
For new findings report sample size, operating conditions, uncertainty and reproducible calculations.
Small datasets may still be recognizable. Avoid unique combinations that could identify an owner.
Report vulnerabilities privately to the maintainer without sharing live secrets.
