# Orneric Bar Restaurant

Phone app for the daily service: tables, orders, kitchen/bar screen, bills, and the owner's "My Day".
Separate from the laundry app at the root of this repository.

Setup guide (French + English): [GUIDE.txt](GUIDE.txt)

| File | What it is |
|---|---|
| `index.html` | The page and its look |
| `app.js` | The app's logic |
| `firebase-config.js` | Connection settings for the Firebase project (fill in once) |
| `firestore.rules` | Security rules: paste into Firebase console → Firestore → Rules → Publish whenever they change |
| `sw.js` | Lets the app open without internet; change its version name on every update |

Status: step 1 of 6 done (logins, tables, orders, kitchen/bar, ready alert, served, cancellations).
