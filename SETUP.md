# Doomsday prep: setup (about 10 minutes)

When you're done, friends open one link, type their name once, and every tap saves to your Google Sheet automatically.

## 1. Make the Google Sheet and its sync link

1. Go to sheets.new and create a blank sheet. Name it something like "Doomsday prep".
2. In the menu, click **Extensions → Apps Script**.
3. Delete everything in the editor, paste in all of `Code.gs`, and click the **Save** icon.
4. Click **Deploy → New deployment**. Click the gear next to "Select type" and pick **Web app**.
   - Execute as: **Me**
   - Who has access: **Anyone**
5. Click **Deploy**, then **Authorize access**. Pick your Google account.
   Google will warn "Google hasn't verified this app". That's normal for a script you wrote yourself: click **Advanced → Go to (project name) (unsafe) → Allow**.
6. Copy the **Web app URL**. It ends in `/exec`.

## 2. Put the link in the page

Open `index.html` in Notepad and find this line near the bottom:

    const SYNC_URL = "";

Paste your URL between the quotes, then save.

## 3. Put it on GitHub Pages

1. Sign in at github.com and click **New repository**. Name it `doomsday`, set it to **Public**, and click **Create repository**.
2. Click **uploading an existing file**, drag in `index.html`, and click **Commit changes**.
3. Go to **Settings → Pages**. Under "Branch", choose **main** and **/ (root)**, then click **Save**.
4. After a minute, your link appears at the top of that page:
   `https://YOUR-USERNAME.github.io/doomsday/`

Send that link to the group chat.

## Viewing the data

Open your Google Sheet:
- **Crew table**: titles down the side, friends across the top, ✓ for each title seen. It updates whenever anyone taps.
- **Data**: one row per friend. Delete a row to remove someone.

## Good to know

- Anyone with the link can add themselves to the sheet. That's fine for a friend group. Don't post the link publicly.
- If you change `Code.gs` later, use **Deploy → Manage deployments → Edit → New version**. That keeps the same URL.
- Picks are tied to each friend's phone or browser. If someone switches devices, they type the same name and tick again, which adds a second row. Delete the old row in **Data**.
