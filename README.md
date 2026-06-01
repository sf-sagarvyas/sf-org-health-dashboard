# SF Org Health Dashboard

A Salesforce LWC-based solution that provides real-time visibility into org governor limits, metadata statistics, and overall health scoring — with historical snapshot tracking.

## Features
- 📊 Real-time governor limit monitoring (API, Async Apex, Bulk API, Streaming, etc.)
- 📦 Metadata stats: Custom Objects, Active Flows, Apex Classes, Triggers, Active Users
- 🏥 Composite Health Score (0–100) with colour-coded status
- 📜 Historical snapshots stored in `OrgHealthSnapshot__c` custom object
- 🔄 One-click refresh

## Architecture
| Component | Type | Purpose |
|-----------|------|---------|
| `orgHealthDashboard` | LWC | Main UI — tiles, progress bars, score, history table |
| `OrgHealthController` | Apex | Calls Limits API & Tooling API via HTTP callout |
| `OrgHealthSnapshot__c` | Custom Object | Persists each health check result |

## Deployment

```bash
# Authenticate to your org
sf org login web --alias myOrg

# Deploy
sf project deploy start --source-dir force-app --target-org myOrg

# Add to an App Page via Lightning App Builder
```

## Requirements
- Salesforce API Version 59.0+
- "API Enabled" permission for deploying user
- Named Credential OR session-based callout (Limits API uses `UserInfo.getSessionId()`)

## Author
**Sagar Vyas** | Salesforce Architect | [github.com/sf-sagarvyas](https://github.com/sf-sagarvyas)
