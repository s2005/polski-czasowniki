# OneDrive Raffle Test

Standalone Android SAF diagnostic. No Polish Trainer changes, no Internet
permission, and no new Microsoft integration. Open or create a disposable
`onedrive-raffle-test.txt` in OneDrive using the system picker. If the picker
can't create a file there, first create a blank file with that name on the
laptop, then use **Choose existing test file**. Do not choose a local download.

Tap **Start** and keep the app open. The first draw is immediate; later draws
are about 60 seconds apart. Each line contains a UTC timestamp, run ID and
sequence number. The app preserves previous lines and uses the same provider
write mode as the trainer. It stops on read, write, read-back or detected
external-change errors. The test only checks read-back from Android's provider:
verify actual arrival by reopening the same file on OneDrive.com on a laptop.
Use **Stop** before closing the app or editing the test file elsewhere.
