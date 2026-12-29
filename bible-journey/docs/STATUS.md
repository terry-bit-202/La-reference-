# What is ready, and what is not

## Works by itself once Supabase and the website are set up
Accounts and password recovery, 180 lessons, 66 examinations marked on the server, unlocking of stages, study timer,
autosaved private notes, prayer journal, favourite verses, Bible reading and search, daily verse, calendar, streaks,
weekly summary, achievements, certificate, export and restore, account deletion, dark mode, text sizes, offline Bible
reading, administration, and study reminders.

## Needs an outside service
| Feature | Needs |
|---|---|
| Everything with an account | A Supabase project |
| Confirmation and password emails for real learners | An email (SMTP) service connected to Supabase |
| Bible Companion, AI translation drafts | An Anthropic API key (paid per use). Without it the app says so |
| Reminders on iPhone | The learner must add the app to the Home Screen first (an Apple rule) |

## Needs people
- **Lessons and examinations are in English only.** In the other six languages the menus, reminders and certificate are
  translated, and the lessons appear in English with a notice. Administration → Translations can write AI drafts; a draft
  stays hidden until an administrator has read it and pressed Publish.
- **All translations of menus and reminders were written by AI and have not been checked by native speakers.** Kirundi and
  Kinyarwanda need this most. Files: `src/i18n/*.json`; reminders can be edited under Administration → Reminders.
- **The curriculum was written by AI.** References and quotations were checked by program against the World English Bible, but a
  pastor or Bible teacher should read the lessons before a public launch.
- The administration pages are in English only.

## Bible texts
| Language | Text | Licence |
|---|---|---|
| English | World English Bible; King James Version | Public domain |
| German | Luther 1912 | Public domain |
| Arabic | Van Dyck | Public domain |
| French, Kiswahili, Kirundi, Kinyarwanda | **None yet.** The English text is shown | Needs a freely licensed text or written permission, for example from the Bible Society |

Modern translations are copyrighted. Add one only with written permission from its publisher.
