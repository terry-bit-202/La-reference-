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
| French | Louis Segond 1910 | Public domain |
| Kiswahili | Biblica Toleo Wazi Neno | CC BY-SA 4.0 (credit shown under Help) |
| Kirundi | Open Kirundi Contemporary Bible (Biblica) | CC BY-SA 4.0 (credit shown under Help) |
| Kinyarwanda | **None yet.** French is offered first, and the learner can choose another | Needs written permission, for example from the Bible Society of Rwanda |

The French, Kiswahili and Kirundi texts came from bible.helloao.org, and the licences above are the ones that library states.
Before a public launch, confirm the two Biblica licences on Biblica's own pages.
The verses were compared with the lesson numbering by program. In French, 14 study headings that had slipped into verses were removed.

Modern translations are copyrighted. Add one only with written permission from its publisher.
