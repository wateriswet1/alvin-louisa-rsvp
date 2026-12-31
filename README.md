# Alvin & Louisa — Wedding RSVP Site

A minimalist modern RSVP website for **Alvin & Louisa** (Sunday, 21 November 2027) that syncs directly to your Google Sheet.

## What’s Included

- `index.html`, `styles.css`, `app.js` — Clean, responsive monochrome RSVP website (zero build step, works anywhere).
- `config.js` — Single file to customize venue, timing, dress code, RSVP deadline, and your Google Apps Script URL.
- `google-apps-script/Code.gs` — Google Sheets backend script tailored to your `Guestlist` columns (`C/D/G` for Louisa, `J/K/N` for Alvin, `Q/R/U` for Friends) plus an automatic `RSVP Responses` log tab.

---

## 1. Connect to Your Google Sheet (3 minutes)

1. Open your **Alvin & Louisa Wedding Checklist** Google Sheet.
2. In the top menu, click **Extensions → Apps Script**.
3. Delete any starter code in `Code.gs` and paste the full contents of `google-apps-script/Code.gs`.
4. Click **Save** (`Ctrl+S`).
5. Click **Deploy → New deployment**.
   - Click the gear icon next to *Select type* and choose **Web app**.
   - **Execute as:** `Me`
   - **Who has access:** `Anyone`
   - Click **Deploy**, authorize permissions when prompted, and copy the **Web app URL** (`https://script.google.com/macros/s/.../exec`).
6. Open `config.js` and paste that URL into `appsScriptUrl`:
   ```js
   appsScriptUrl: "https://script.google.com/macros/s/YOUR_SCRIPT_ID/exec"
   ```

### What happens when a guest submits the form?
- **Guestlist tab:** Finds the guest (prioritizing their selected group: Louisa / Alvin / Friends), checks off their **RSVP** box if attending, and appends any dietary notes or remarks to their **Remarks** column without overwriting existing notes (like `VIP`). If they list accompanying guests, it matches and updates those rows too.
- **RSVP Responses tab:** Auto-creates a clean log of every submission (timestamp, name, group, attending, guest count, accompanying guests, dietary preferences, remarks/wishes, and whether a Guestlist row matched) so nothing is ever lost.

---

## 2. Update Wedding Details

Edit `config.js` anytime to update:
- `venueName` & `venueAddress`
- `timeDisplay` & `calendar.startLocal` / `calendar.endLocal`
- `dressCode`
- `rsvpDeadline`

---

## 3. Publish Online (Free)

Because this is a pure static site with no build step, you can publish it in under a minute on any static host:
- **Netlify Drop:** Drag and drop the `alvin-louisa-rsvp` folder at https://app.netlify.com/drop
- **GitHub Pages:** Push this folder to a GitHub repository and enable Pages under **Settings → Pages**.
- **Vercel / Cloudflare Pages:** Connect the folder or repo and deploy directly.
