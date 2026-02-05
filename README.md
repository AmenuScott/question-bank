# Imma PDF Upload/Download Site

Simple project for student PDF uploads by year/course.

Quick start

1. Install dependencies:

```bash
npm install
```

2. Run server:

```bash
npm start
```

3. Open: http://localhost:3000

Notes
- Uploaded files are stored in `uploads/<year>/<course>` and served at `/uploads/...`.
- This sample app does not include authentication — add it before using in production.
 
Question's Bank — Upload/Download PDF site

Quick setup

1. Install deps:

```powershell
npm install
```

2. Create a `.env` with `SESSION_SECRET=your_secret` and any other settings.

Local run

```powershell
npm start
# open http://localhost:3000
```

Git & GitHub

I initialized a local git repo and made the initial commit.
To push to GitHub:

1. Create a repo on GitHub (via web UI).
2. Add the remote and push:

```bash
# replace USER/REPO with your GitHub repo
git remote add origin https://github.com/USER/REPO.git
git push -u origin main
```

Deploy the frontend to Netlify

This project contains both a Node/Express backend and a static frontend in `public/`.
Netlify is great for static sites — to deploy the frontend only:

- Connect your GitHub repo in Netlify, set the `publish directory` to `public`, and leave the build command empty (or set to your build step if you add one).
- Or use the Netlify CLI:

```bash
npm i -g netlify-cli
netlify login
netlify deploy --dir=public --prod
```

Hosting the backend

The Express backend (file uploads, admin session) requires a Node server and cannot run as-is on Netlify's static hosting. Recommended options:

- Vercel (Serverless functions or Deploy a Node server)
- Render (easy Node service)
- Railway

Simplest path: deploy the backend to Render or Railway and deploy the `public/` folder to Netlify (so the static UI is on Netlify while API runs on a server). Update `public/app.js` endpoints (if needed) to point to your backend URL.

Notes

- `uploads/` directory is local; production deployments should use persistent storage (S3, etc.).
- Keep `.env` out of source control (it's in `.gitignore`).
