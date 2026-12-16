# I.EVO Secret Santa

People write a letter (name, department, up to 5 wishes or an idea). The organiser draws names once. Everyone comes back with their name and a 4-digit PIN to unwrap one colleague's name and wish list. Budget: ₹500 to ₹1,000.

| Page | Who | What |
|---|---|---|
| `/` | Everyone | Write a letter, or open your page with name and PIN |
| `/letter/...` | One person | Edit wishes before the draw, unwrap the name after |
| `/admin` | Organiser | See who joined, draw names, reset PINs |

## Run it on your Mac

```
npm install
npm start
```

Open http://localhost:3000. The local `/admin` password is `northpole`. No database is needed locally: data is kept in `local-data`.

Run the tests with `npm test`.

## Deploy on Render

In Render choose New, then Blueprint, and pick this repo. `render.yaml` creates the web service and the database, and asks for these values:

| Setting | Needed | What it is |
|---|---|---|
| `ADMIN_PASSWORD` | Yes | Password for `/admin`. Use a long one. |
| `JOIN_CODE` | Recommended | A word people must enter to join, so strangers can't. Share the link as `/?code=yourword` and it fills itself in. |
| `EXCHANGE_DETAILS` | Optional, add by hand | Shown to everyone, for example `24 December, 4 pm, canteen`. |

The app sends no messages. HR emails everyone the link twice: once to join, once after you draw the names.

**Already have a free Render database?** Render allows one per workspace, so the Blueprint will fail. Create a Web Service by hand instead (build `npm ci --omit=dev`, start `npm start`), set `NODE_ENV` to `production`, and set `DATABASE_URL` to the internal URL of a database in the same region. This app only touches its own two tables, `santa_people` and `santa_state`.

## Good to know

- Names are shuffled into one random ring, so nobody draws themselves and nobody is left out.
- If someone leaves after the draw, remove them in `/admin`. Only their Santa gets a new person, and the front page asks people who already looked to check again. `/admin` never says whose match changed.
- `/admin` never shows matches or wish lists. The list marks any present that has been opened.
- If someone forgets their PIN, find them in `/admin` by department and name and press Reset PIN. You get a one-time code to pass on, and they choose a new PIN only they know.
- Anyone who can open the database in Render could look up matches there, so nobody who is playing should.
- A free Render service sleeps after 15 quiet minutes and takes about a minute to wake. Open the site just before you share the link.
- A free Render database expires 30 days after it is created.
