# Kea Flight School

A ground school for young pilots: three flight plans of nine lessons, hands-on activities,
check rides, badges and a logbook. Made for Angus, to use on an iPad or a laptop.

**Open it:** https://app.bravozulu.co.nz/kea/ (part of the Bravo Zulu Academy site; its home page is one level up)

## How it works

- The whole app is `kea/index.html`, served by GitHub Pages with the rest of the Bravo Zulu site.
- Progress is saved to **Google Firebase** (Cloud Firestore), so it follows each pilot to any
  device and survives a reset iPad or laptop. Any grown-up can create a family login (Firebase
  Authentication, email and password) and add their children as pilots inside it. Each family
  login can only see, change or delete its own pilots (`firestore.rules`). A grown-up signs in
  once per device; after that the app opens straight to the flight plan.
- `cloud.js` connects the app to Firebase. `config.js` names the Firebase project (these values
  are not secret; the family logins and `firestore.rules` control who can read and write).
- `sw.js` keeps the app on the device so it also opens without the internet. Progress made
  offline syncs when the connection is back.

## On a laptop

Open the link in Chrome, Edge or Safari and sign in. Chrome and Edge can also install it as an
app with its own icon (the install button in the address bar).

## On the iPad

Open the link in Safari and tap **Share → Add to Home Screen**. Open Kea Flight from the Home
Screen and sign in there (Home Screen apps keep their own sign-in, separate from Safari).

## Grown-ups

*Pilots and settings → Grown-ups only* has early access to the next flight plan, resetting a pilot,
signing a device out, deleting the family's logbook and login (the password is asked again), and
the privacy note ("What Kea Flight School keeps"), which is also on the sign-in screen.

## Firebase setup (once)

1. Create a Firebase project.
2. Authentication: turn on **Email/Password** and add the site's address (`app.bravozulu.co.nz`, and
   `bravozulu.co.nz` once the site moves there) to the authorized domains. Leave the user actions (sign-up and delete) switched on: families
   create and delete their own logins in the app.
3. Firestore Database (Standard edition, australia-southeast1, production mode), then publish
   the rules in `firestore.rules`.
4. Register a web app and put its `firebaseConfig` values in `config.js`.
