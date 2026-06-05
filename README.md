# Weekly Priority Canvas

Local-first, draggable 2x2 priority board (Impact x Effort) with **on-demand WorkIQ suggestions** and **Graph-based weekly suggestions** via localhost connector. Everything runs locally with no cloud deployment.

## Architecture

- **Frontend**: Static HTML/CSS/JS on port 8080 (Python `http.server`)
- **Connector**: Node.js Express on `127.0.0.1:8787` (localhost only, CORS-restricted)
- **Auth**: MSAL device-code flow for M365 (no browser callback needed)
- **Ranking**: Deterministic local heuristics (no external LLM)
- **Suggestions**: On-demand fetch from WorkIQ or Microsoft Graph
- **Data**: Browser localStorage (no cloud sync)

## Quick Start

### Terminal 1: Frontend
```bash
cd c:\Users\jeweigel\weekly-priority-canvas
py -m http.server 8080
```
Then open http://localhost:8080

### Terminal 2: Connector
```bash
cd connector
npm install
copy .env.example .env
# Set CLIENT_ID in .env
npm start
```

## Microsoft 365 Setup

1. **Register app**: https://portal.azure.com → Azure AD → App Registrations → New
   - Name: "Weekly Priority Canvas Local"
   - Account type: "Accounts in this organizational directory only"
   - No Redirect URI needed

2. **Add API permissions**: API Permissions → Add Permission → Microsoft Graph → Delegated
   - `User.Read`
   - `Mail.Read` 
   - `Calendars.Read`
   - Click "Grant admin consent"

3. **Configure `.env`** in `connector/`:
   ```
   TENANT_ID=common
   CLIENT_ID=<your_client_id_from_azure>
   SCOPES=User.Read,Mail.Read,Calendars.Read
   PORT=8787
   ```

4. **Test**: Run `npm start`, then click **Connect Microsoft 365** in the UI

## Suggestion Sources

### Option 1: Fetch from WorkIQ (On-Demand)
- Click **Fetch from WorkIQ** button
- Connector attempts to call WorkIQ MCP (if configured)
- Falls back to local heuristic suggestions if MCP unavailable
- All ranking is deterministic and local

### Option 2: Fetch Weekly Suggestions (Graph-Based)
- Requires M365 connection first
- Fetches recent emails and upcoming meetings
- Ranks automatically using local heuristics
- Instant, no external API calls

## Workflow

### Add Tasks
- Paste tasks (one per line) → Click **Merge Into Board** (input auto-clears)
- Or click **Add Single Card** for single task (input auto-clears)

### Get Suggestions
1. Click **Connect Microsoft 365** (follow device code in terminal)
2. Choose:
   - **Fetch from WorkIQ** → Get WorkIQ-powered suggestions, or
   - **Fetch Weekly Suggestions** → Get Graph-based suggestions
3. Review suggestions in "Direct Weekly Feed" panel
4. Click **Import Suggestions** → Add selected suggestions to board

### Organize Board
- Cards auto-placed into quadrants (impact/effort scoring)
- Drag to override placement
- Quadrants: Quick Wins | Big Bets / Fill-Ins | Money Pits

### Complete Tasks
- Click checkbox on card → Moves to Completed
- Click **Clear Completed** to remove completed cards

### Reset
- **Clear Active Board** → Remove all active cards, keep completed
- **Full Reset** → Wipe everything

## Endpoints

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/health` | GET | Check connector status |
| `/api/auth/connect` | POST | Start M365 device-code sign-in |
| `/api/auth/disconnect` | POST | Clear M365 tokens |
| `/api/suggestions/weekly` | GET | Fetch Graph-based suggestions |
| `/api/suggestions/workiq` | GET | Fetch WorkIQ suggestions (with fallback) |

## Card Auto-Placement (Local Heuristics)

No external LLM. Scoring based on keyword patterns:

- **Impact**: High for "launch", "customer", "incident", "security", "urgent"
- **Effort**: High for "build", "refactor", "migrate", "design"
- **Urgency Bonus**: Applied for "today", "asap", "deadline", "this week"

### Quadrant Mapping
- **Quick Wins**: High impact + low effort
- **Big Bets**: High impact + high effort
- **Fill-Ins**: Low impact + low effort
- **Money Pits**: Low impact + high effort

## Persistence

- Board state: Browser localStorage (`weekly-priority-canvas-v2`)
- M365 tokens: Local connector cache (`.token-cache.json`)
- Completed cards: Retained unless **Clear Completed** clicked
- All data stays on your machine

## File Structure

```
weekly-priority-canvas/
├── index.html               # UI layout
├── app.js                   # State & event handlers
├── styles.css               # Dark bold theme
├── README.md
├── connector/
│   ├── server.js            # Express API (4 endpoints)
│   ├── auth.js              # MSAL device-code auth
│   ├── mcp-bridge.js        # WorkIQ MCP integration shim
│   ├── package.json
│   ├── .env.example
│   ├── sources/
│   │   ├── m365.js          # Microsoft Graph fetcher
│   │   └── workiq.js        # WorkIQ provider (on-demand)
│   └── pipeline/
│       └── rank.js          # Local ranking engine
```

## Troubleshooting

| Issue | Solution |
|-------|----------|
| "Connector: unavailable" | Check `npm start` running, test http://127.0.0.1:8787/api/health |
| "Not connected" error | Click **Connect Microsoft 365**, follow device code in terminal |
| No suggestions | Check browser console, verify connector responding to `/api/health` |
| Syntax errors | Run `node --check server.js` in connector directory |

## Security & Privacy

- Connector runs on localhost with CORS blocking non-local requests
- No credentials sent outside Microsoft Graph (your own M365 account)
- No external LLM endpoints or cloud deployment
- All data stays on your machine
- WorkIQ integration only activates on button click (no auto-sync)
