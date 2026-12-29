# Bible Journey: 6 Months With God's Word

*6 Months. One Bible. A Lifetime of Understanding.*

180 guided lessons through all 66 books, an examination after every book, private notes and prayers,
study reminders, an AI Bible Companion and seven languages.

- **[docs/SETUP.md](docs/SETUP.md)**: put it online, step by step, no programming needed.
- **[docs/STATUS.md](docs/STATUS.md)**: what works, what needs an outside service, what still needs people.

## For developers

| Folder | What is in it |
|---|---|
| `src/` | The app (React, TypeScript, Tailwind) |
| `supabase/migrations/` | Tables, privacy rules, journey rules, reminders, curriculum |
| `supabase/functions/` | Server code: `companion` (AI), `translate` (AI drafts), `send-reminders` (push) |
| `content/` | The curriculum in readable text. `npm run content` checks it and rebuilds the SQL files |
| `public/bible/` | Public-domain Bible texts |

`npm install`, `npm run dev`, `npm run build`, `npm test`. The database tests run only when a throw-away Supabase is
given; see the top of `tests/backend.test.mjs`.

After launch, edit lessons in the app's Administration pages, not in `content/`.
