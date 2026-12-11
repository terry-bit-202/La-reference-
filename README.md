# Blanchisserie La Référence

Laundry management app for the two branches (Rwagasore and Avenue de Luxembourg): orders,
payments, credits, expenses, equipment and daily cash closing. It works on phones as an
installable app, and data is shared live through Firebase.

Full setup guide: [GUIDE_FIREBASE.txt](GUIDE_FIREBASE.txt) (French and English).

## Files

| File | What it is |
|---|---|
| `index.html` | The whole app |
| `firebase-config.js` | Connection settings for the Firebase project |
| `firestore.rules` | Security rules: **must be pasted into the Firebase console** (Firestore → Rules → Publish) whenever they change |
| `sw.js` | Lets the app open offline |
| `logo.webp`, `icon-*.png`, `manifest.webmanifest` | Logo and phone-app icon |

## When you update the app

1. Upload the changed files.
2. In `sw.js`, change the version name (`lr-online-v11` → `lr-online-v12`, and so on) so phones pick up the new version.
3. If `firestore.rules` changed, paste it into the Firebase console and press **Publish**.

## Security notes

- The key in `firebase-config.js` is not a password, but this repository is public. In the Google Cloud
  console (APIs & Services → Credentials), restrict the key to your website's address.
- Every address the app is opened from (Netlify, GitHub Pages…) must be listed in Firebase
  Authentication → Settings → Authorized domains.
