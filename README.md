# Exhale with Erica · Sign-ups

The sign-up portal for Exhale with Erica clients. The page is hosted for free on GitHub Pages, and sign-ups are saved to a Google Sheet in Erica's Google account.

The public page shows only initials. Full names, emails, phones and deposits live in the Google Sheet, and on the page only after signing in at `#erica`.

## One-time setup (about 5 minutes)

### 1. Make the Google Sheet
1. Go to sheets.new and name the sheet **Exhale sign-ups**.
2. In the sheet, open **Extensions → Apps Script**.
3. Delete what is there, and paste in everything from `apps-script/Code.gs` in this repository.
4. On the line `const ADMIN_PASSCODE = 'change-me';`, change `change-me` to a passcode only you know. Save.
5. In the toolbar, choose **setup** from the function menu and press **Run**. Approve the access Google asks for (it is your own script). This creates the **Lists** and **Signups** tabs with your current lists.
6. Press **Deploy → New deployment**, click the gear, and choose **Web app**.
   - Execute as: **Me**
   - Who has access: **Anyone**
7. Press **Deploy**, and copy the **Web app URL** (it ends in `/exec`).

### 2. Connect the page to the sheet
Open `config.js` in this repository, press the pencil to edit, paste the URL between the quotes, and commit.

### 3. Turn on GitHub Pages
In this repository: **Settings → Pages → Build and deployment → Source: Deploy from a branch**, branch **main**, folder **/ (root)**, then **Save**. After a minute your page is live at `https://<your-username>.github.io/exhale-signups/`.

## Using it
- **Clients** open the link, choose a list, and add their own name, email, phone and deposit status. They can take their own name off from the same browser.
- **You** open the link with `#erica` at the end, enter your passcode, and get your tools: add people, tick deposits, remove names, edit, close or delete lists, and copy a list. "See it as a client" shows the public view.
- **The Google Sheet** is your record. The Signups tab has every detail, and you can tick deposits there too.

## If you change Code.gs later
Use **Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy** so the URL stays the same.
