# School Garden

A small private homeschool website: lessons for each day, a calendar, subject pages, and tools for parents. You need a family login to see anything.

## Every day

- **Today** shows the lessons. Tap **I did it** and a sprout becomes a flower. Tap again to undo it.
- **Read to me** is a small switch under **Sign out**. When it is off, tap the arrow on a card to see the directions.
- Parents can press **Shift to…** on an unfinished lesson. It moves to the next school day, under **Previous tasks to grab from**.

## The Parents page

| To do this | Open |
|---|---|
| Add, change, move or hide a lesson | Lessons for a day |
| Change topics, or the lessons that repeat | Weekly topics, Daily schedule |
| Add a trip or a day off | Trips and days off |
| Log hours, see totals, print or download them | Hours log |
| Find past lessons, hours, notes and trips | Look up records |
| Load a new plan, save a backup, or remove the plan | Import, backup, remove |

**Hours are never logged by themselves.** Open **Hours log**, pick the day, check the suggestions and save.

**Download a backup each month**, and before you import or remove a plan. Backups hold private family information, so keep them off this website's repository and out of shared folders. A backup can bring back the plan. Finished lessons, notes and hours in it are for safekeeping and are not loaded back in.

## Set up an iPad

1. Open the website in Safari.
2. Tap **Share**, then **Add to Home Screen**.
3. Open it from the new icon and sign in with the student login. It stays signed in.

## If something goes wrong

| You see | Try this |
|---|---|
| "No internet" | Check the Wi-Fi. Keep the page open, and marks made offline save when it is back |
| "No access" | That login is not on the family list. See below |
| Something did not save | Refresh and try again. Check that the newest rules are published |
| An old version of the site | Close the page and open it again |
| A forgotten password | Firebase console → Authentication → Users → the menu beside the login → Reset password |

## Logins

There is no sign-up page. To add a login, open the Firebase console:

1. **Authentication → Users → Add user.** Copy the new User UID.
2. **Firestore Database → Data → members → Add document.** Use the User UID as the document ID. Add a text field named `role` with the value `parent` or `student`.

To remove someone, delete their `members` document and their login.

## Keep it private

This repository is public. **Never put names, photos, places, trip dates, lessons, emails, passwords, plan files or backups in it.** Family information belongs only in the website after you sign in.

## For whoever helps with the code

- `npm install`, then `npm run dev`. Copy `.env.example` to `.env.local` and fill in the Firebase web settings.
- `npm test` runs the tests. They use made-up dates and lessons only.
- Pushing to `main` publishes the site through GitHub Actions. The same four settings are saved as repository variables.
- `firestore.rules` protects the data. After changing it, publish it in the Firebase console under **Firestore Database → Rules**.
- It all runs on free plans. It has no billing, analytics or outside trackers.
