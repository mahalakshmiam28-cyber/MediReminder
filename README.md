# CarePulse

CarePulse is a lightweight healthcare appointment and medicine tracker with patient and doctor dashboards. It uses a built-in Node.js HTTP server and stores application data in `data/db.json`.

## Requirements

- Node.js 18 or newer
- npm (included with Node.js)

## Run locally

```powershell
npm start
```

Open [http://localhost:8080](http://localhost:8080). To use another port, set `PORT` before starting, for example:

```powershell
$env:PORT = "8081"
npm start
```

The server serves `index.html`, `styles.css`, `app.js`, and files under `assets/`. Persistent data is stored in `data/db.json`.

## Project files

- `server.js` — HTTP server and API
- `index.html` — application interface
- `styles.css` — layout and styling
- `app.js` — browser-side behavior
- `data/db.json` — local application data
- `assets/` — image assets

## Demo accounts

The starter data includes demo accounts. Use the credentials shown in the sign-in screen or inspect the `users` entries in `data/db.json`.

## Web link

For a link on your own network, run the server on a reachable machine and use that machine's IP address and port, such as `http://<machine-ip>:8080`. A public internet link requires deploying this Node.js app to a hosting provider; this repository does not include a deployment configuration.
