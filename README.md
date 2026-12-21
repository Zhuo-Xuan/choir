# Choir Studio

Choir Studio helps choir members find a song, practice one vocal part with piano audio, and optionally compare their singing with the expected notes.

The website is a Next.js app in `D:\code\choir`. Music recognition runs in a separate FastAPI service in `backend/`. That split lets the processing service move to another host later without rewriting the pages.

## What works now

- Home, categories, search, song pages, and a practice studio
- Username accounts with a recovery code
- Private PDF upload, recognition, review, past scores, and deletion
- Optional publishing after an explicit permission check
- Piano playback, speed changes, measure jumps, and synchronized sheet music
- Browser pitch detection for singing evaluation
- Practice history for signed-in users

If Supabase environment variables are empty, Choir Studio uses a local development store in `data/local`. That store is for this computer. It is not a substitute for the hosted database when you deploy.

## Required software

- Node.js 20.9 or newer
- Python 3.12 or newer
- Audiveris 5.11, used for PDF recognition
- A current browser

Check the tools in PowerShell:

```powershell
node -v
npm -v
python --version
& "C:\Program Files\Audiveris\Audiveris.exe" -version
```

If Audiveris is missing:

```powershell
winget install --id audiveris.org.Audiveris --exact
```

## Install

Open PowerShell in `D:\code\choir`:

```powershell
Set-Location D:\code\choir
npm install
python -m pip install -r backend\requirements.txt
```

## Run the website

Use two PowerShell windows. Both start in `D:\code\choir`.

Window 1, the processing service:

```powershell
Set-Location D:\code\choir
python -m uvicorn backend.api:app --reload --port 8000
```

Window 2, the website:

```powershell
Set-Location D:\code\choir
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

The processing service must be running before you upload a PDF. Library songs already include MusicXML and MIDI, so you can practice those without uploading.

## Accounts

1. Open **Account** and create a username.
2. Copy the recovery code. It is shown once.
3. The same browser stays signed in.
4. On another device, log in with the username and the recovery code.

Username rules: 3 to 20 characters, letters, numbers, and underscores. `ChoirFan` and `choirfan` are the same name.

A username alone cannot open another person's account.

Anonymous or local sessions have limits. Clearing cookies signs you out. There is no email reset yet. The design leaves room for email, password, or Google sign-in later.

## Upload and recognition

1. Sign in.
2. Open **Upload**.
3. Choose a PDF and enter the title, composer, and category.
4. Wait while Audiveris writes MusicXML and music21 extracts vocal parts.
5. Review the score, rename parts if needed, and save.
6. Practice from **Past scores**.

Recognition can make mistakes on scans and crowded pages. The review screen is there for that reason.

Uploading does not publish the score.

## Practice

On a song page, choose a vocal section and open practice.

- **Piano Mode** plays the part. Speed changes keep the same pitch.
- **Singing Evaluation Mode** asks for the microphone, draws your pitch, and reports correct, too high, too low, or no singing detected.
- Silence is not treated as a sung note.
- Microphone audio is not saved.

## Publish

On a saved private score, confirm that you have permission to distribute the sheet music, then publish. The shared library can then show that song.

## Supabase, when you are ready to host accounts in the cloud

1. Create a project at [https://supabase.com](https://supabase.com).
2. Turn on **Anonymous** sign-ins in Authentication settings.
3. Open the SQL editor and run `supabase/migrations/202612180001_schema.sql`, then `supabase/migrations/202612180002_rls_and_storage.sql`.
4. Copy `.env.local.example` to `.env.local`.
5. Paste the project URL, anon key, and service role key.
6. Restart `npm run dev`.

Never put the service role key in frontend code. Never commit `.env.local`.

## Change category names

Edit `src/config/categories.ts`. If you use Supabase, update the matching rows in `choir_categories` as well.

## Deploy

1. Push the repository to GitHub.
2. Import the Next.js app into Vercel and add the same environment variables.
3. Host the FastAPI service on a machine that can run Audiveris and keep requests open for several minutes. Vercel is a poor fit for that job.
4. Set `PROCESSING_API_URL` on Vercel to the public address of the FastAPI service.

## If something fails

- **Upload says the processing service failed.** Start Uvicorn on port 8000, then try again.
- **Audiveris was not found.** Install Audiveris or set `AUDIVERIS_PATH`.
- **The microphone is blocked.** Allow it for localhost, or stay in Piano Mode.
- **Port 3000 is busy.** Run `npm run dev -- -p 3001`.
- **`npm run build` fails.** Read the file path in the error. That file is the one to fix.
