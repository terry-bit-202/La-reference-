# Putting Bible Journey online

You need about an hour and a computer. You do not need to write any code.
You will create accounts at **Supabase** (accounts, data, reminders) and **Netlify** (the website).
The AI Companion also needs an account at **Anthropic**; everything else works without it.

## 1. Create the database
1. Go to supabase.com, sign up, and press **New project**. Choose a region near your learners. Keep the database password safe.
2. Open **SQL Editor**. The folder `supabase/migrations` has 9 files. In the order of their numbers, open each file,
   copy everything, paste it into a new query and press **Run**. Wait for "Success" before the next one.

*You know it worked when:* **Table Editor → lessons** shows 180 rows.

## 2. Add the three server functions
Open **Edge Functions → Deploy a new function → Via editor**. Do this three times:

| Name (exactly) | Paste the contents of |
|---|---|
| `companion` | `supabase/functions/companion/index.ts` |
| `translate` | `supabase/functions/translate/index.ts` |
| `send-reminders` | `supabase/functions/send-reminders/index.ts` |

For **each** function open its settings and switch **Verify JWT** (also called "Enforce JWT verification") **off**, then save.
The functions check who is calling by themselves.

## 3. Connect the app
1. In Supabase open **Project Settings → API**. Copy the **Project URL** and the **anon / publishable** key.
2. Open `public/config.js` (on GitHub: press the pencil) and paste them between the quotation marks. Save.

These two are safe to publish. **Never** put the `service_role` / secret key or the AI key there.

## 4. Put the website online
1. At netlify.com choose **Add new project → Import from GitHub** and pick the repository.
2. If the app is inside a folder, set **Base directory** to `bible-journey`. Leave the rest as it is and press **Deploy**.
3. Copy the address Netlify gives you, for example `https://my-journey.netlify.app`.
4. Back in Supabase: **Authentication → URL Configuration**. Put that address in **Site URL**, and the same address followed
   by `/**` in **Redirect URLs**.

*You know it worked when:* you open the address, create an account, receive an email, and see "Day 1 of 180".

## 5. Email for your learners (needed before you invite people)
Supabase's built-in email is only for trying things out: it is very limited and may refuse addresses outside your own team.
Under **Authentication → Emails → SMTP settings** connect an email service (for example Brevo, Resend or your own mail provider).
Without this, new learners may never receive their confirmation or password emails.

## 6. Make yourself the administrator
Create your own account in the app first. Then run this in the **SQL Editor**, with your email address:

```sql
insert into public.admins (user_id) select id from auth.users where email = 'you@example.com';
```
Reload the app. **Administration** appears in the menu.

## 7. Switch on the AI (optional, costs money per question)
1. At console.anthropic.com create an account, add credit, set a **monthly spending limit**, and create an API key.
2. In Supabase: **Edge Functions → Secrets → Add**: name `ANTHROPIC_API_KEY`, value: the key.

Optional secrets: `AI_DAILY_LIMIT` (questions per person per day, normally 30), `CLAUDE_MODEL` (to use another Claude model),
`PUSH_CONTACT` (`mailto:` and your address, so push services can reach you).
The standard model requires Anthropic to keep requests for 30 days; say so in your privacy notice.

## 8. Test the reminders on a real phone
1. Open the site on the phone. **iPhone:** first Share → *Add to Home Screen*, and open it from there.
2. **Settings → Reminders → Send me reminders on this device**, and allow notifications.
3. Press **Send a test reminder**. It should arrive in a few seconds.
4. Set the study time to about 32 minutes from now and close the app. Reminders should come 30, 15 and 5 minutes before.

Nothing arrives? Look at **Administration → Issues**: failed deliveries are written there.

## If something goes wrong
| You see | Do this |
|---|---|
| "One step left: connect the app" | Step 3 is not finished, or Netlify has not rebuilt yet |
| "The Bible Companion has not been switched on yet" | Step 7 |
| The email link opens a wrong page | Step 4, point 4 |
| Reminders switch gives an error | `send-reminders` is missing or Verify JWT is still on (step 2) |
