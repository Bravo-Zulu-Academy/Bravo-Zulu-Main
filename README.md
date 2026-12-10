# Bravo Zulu Academy

Adventure schools for young explorers, at **https://app.bravozulu.co.nz/**:

| Address | What it is |
| --- | --- |
| `/` | The Bravo Zulu home page |
| `/kea/` | **Kea Flight School**, the app (open now) |
| `/orca/` | Orca Sailing School (coming soon) |
| `/tuatara/` | Tuatara Adventure School (coming soon) |

Served by GitHub Pages from this branch. Progress is saved to Google Firebase (Cloud Firestore)
behind family logins that any grown-up can create; each login can only read, change or delete its
own children's records (`firestore.rules`). One sign-in covers every school, because they all live
on this one address.

The app's own notes are in `kea/README.md`. The build tools are on the `build-tools` branch.
