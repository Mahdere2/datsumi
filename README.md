# Datsumi — SQL & NoSQL Database Client

**Explore databases, run queries and review data changes inside VS Code.** Connect to PostgreSQL, SQLite, MySQL, MongoDB, Redis, DuckDB and more.

[![Install Datsumi](https://img.shields.io/badge/Install_for_VS_Code-007ACC?style=for-the-badge)](https://marketplace.visualstudio.com/items?itemName=philipp-manhart.datsumi)
[![Marketplace version](https://img.shields.io/visual-studio-marketplace/v/philipp-manhart.datsumi)](https://marketplace.visualstudio.com/items?itemName=philipp-manhart.datsumi)
[![Installs](https://img.shields.io/visual-studio-marketplace/i/philipp-manhart.datsumi)](https://marketplace.visualstudio.com/items?itemName=philipp-manhart.datsumi)
[![MIT](https://img.shields.io/badge/license-MIT-22863a)](https://github.com/Philipp-Manhart/datsumi/blob/main/LICENSE)

**12 database engines · All features free · No account, subscription or Datsumi usage analytics**

Try **Datsumi: Explore a Sample Database** from the Command Palette in a trusted workspace. Press **Ctrl+Enter** (**Cmd+Enter** on macOS) to see revenue by customer. The sample uses a local SQLite file and needs no server or credentials.

![Query results, staged edits, SQL review and relationships in VS Code](apps/extension/media/demo.gif)

## SQL, documents, and keys

**Relational:** SQLite · DuckDB · PostgreSQL · MySQL · MariaDB · SQL Server · Oracle · ClickHouse · libSQL · Turso.

**Documents and keys:** MongoDB · Redis.

Neon and Supabase connection presets reuse PostgreSQL support. Capabilities and authentication modes vary by engine and deployment; see the [support matrix](https://github.com/Philipp-Manhart/datsumi/blob/main/docs/support-matrix.md).

## Your everyday database tools

- **Write SQL in your editor.** Connection-aware table and column suggestions, keyword completion, formatting, query plans, and Ctrl/Cmd+Enter to run.
- **Keep results within reach.** A bottom results panel with multiple tabs, pinning, names, sorting, paging, search, column controls, and record/JSON inspectors.
- **Copy straight into a spreadsheet.** Ctrl/Cmd+A → Ctrl/Cmd+C copies data across result pages as clean TSV. Add Shift to A for column names. UI labels, types, and statistics stay out of the clipboard.
- **Review before you write.** Stage several SQL cell/row edits, inspect the generated SQL, then explicitly commit. Supported transactional batches use conflict detection; document/key changes have their own review workflow.
- **See how tables connect.** Explore declared foreign keys in a relationship diagram, rearrange tables, and jump into their data.
- **Pick up where you left off.** Find queries by database in the sidebar's Query History, save favorites, and reopen SQL without executing it.
- **Keep queries organized.** Move connections into groups, save selected SQL or JSON to a named collection, or run a query without adding it to history.
- **Compare schemas.** Select two relational connections to compare tables, column types and primary keys in the VS Code diff editor.

## Changes you can review

Import CSV or a JSON array of flat objects into an editable table, or change individual cells. Stage your changes, choose **Review SQL**, then **Commit changes** and confirm. Views, keyless tables, ambiguous query results, and unsupported targets explain why editing is unavailable. ClickHouse grids are read-only.

![Review staged changes before committing them](apps/extension/media/review-changes.png)

## Relationships, at a glance

Use **View Relationships** from a connection or table to explore the schema. Filter to a table, follow declared foreign keys, and browse the connected data.

![Table relationships inside VS Code](apps/extension/media/relationships.png)

## Get started

1. Install Datsumi, then open its icon in the Activity Bar.
2. Click **+ → Add Database Connection**. Choose a database file or enter server details, test the connection when available, and connect.
3. Open a table to browse, or choose **New Query** and press **Ctrl+Enter** on Windows/Linux or **Cmd+Enter** on macOS.

Results appear beside Terminal in the bottom panel. Press **Down Arrow** on the last row to move to the first cell of the next page when **Next** is available. **Shift+Down Arrow** extends the selection within the current page.

Query History is in the sidebar. **Datsumi: Getting Started** opens a short walkthrough; **Datsumi: Help and Privacy…** opens guides bundled with the extension, even offline.

Install Datsumi from the [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=philipp-manhart.datsumi), or install a `.vsix` from [GitHub Releases](https://github.com/Philipp-Manhart/datsumi/releases) through **Extensions → … → Install from VSIX…**.

## Fits your workspace

Datsumi is built for desktop VS Code on **Windows, macOS, and Linux**, including remote extension hosts. Use VS Code **1.104.0 or newer** in a trusted workspace. End users do not need npm, a compiler, or a separate Node installation. JavaScript drivers are bundled; DuckDB downloads a verified native package for your platform on first use.

Choose compact or comfortable rows, page sizes, type labels, NULL display, SQL formatting, and history retention in Settings: **`@ext:philipp-manhart.datsumi`**. Your existing default SQL formatter is preserved; use **Format SQL** directly or explicitly select Datsumi as your formatter.

## Your connections and data

Credentials can stay in session memory or use VS Code SecretStorage. SSH tunneling supports key/agent authentication and host-key verification; supported secure database transports verify TLS by default. Datsumi has no application analytics backend or account service.

Query history is unencrypted on the extension host. Choose whether to keep it on first use, or use **Run Query Without History**. Persisted edit-draft recovery is optional and off by default. Exact clipboard copying has explicit memory limits; incomplete captures are refused rather than silently copied. Use filtered-table export for larger transfers, or spreadsheet-safe CSV for untrusted formula-like text.

Enable **Toggle Browse-Only Mode** to block query execution and edits in Datsumi while retaining table browsing. Server permissions remain unchanged. Use a database-enforced read-only account when writes must be prohibited. [Privacy details](https://github.com/Philipp-Manhart/datsumi/blob/main/PRIVACY.md).

## Open source, with everything included

Datsumi's source is [MIT-licensed](https://github.com/Philipp-Manhart/datsumi/blob/main/LICENSE). There is one edition: no feature unlocks or paid Pro tier. Dependencies retain their own licenses and notices.

[Source & contributions](https://github.com/Philipp-Manhart/datsumi) · [Report a bug](https://github.com/Philipp-Manhart/datsumi/issues) · [Settings](https://github.com/Philipp-Manhart/datsumi/blob/main/docs/settings.md) · [Connection help](https://github.com/Philipp-Manhart/datsumi/blob/main/docs/connection-troubleshooting.md) · [Security reporting](https://github.com/Philipp-Manhart/datsumi/blob/main/SECURITY.md)

## Develop Datsumi

Use Node.js 24+ and the Bun version in package.json.

```sh
bun install --frozen-lockfile
bun run check
bun run --cwd apps/extension build
```

Open this repository in VS Code and use **Debug Datsumi Extension** (F5). [CONTRIBUTING.md](CONTRIBUTING.md) explains the workspace, sample databases, testing, and adapter contract. [PUBLISHING.md](PUBLISHING.md) covers local validation and publishing; [TODO.md](TODO.md) tracks follow-up validation. Validation runs locally.

## Help shape Datsumi

[Ask a question](https://github.com/Philipp-Manhart/datsumi/discussions) · [Find a first issue](https://github.com/Philipp-Manhart/datsumi/issues?q=is%3Aopen+label%3A%22good+first+issue%22) · [Read the roadmap](https://github.com/Philipp-Manhart/datsumi/blob/main/docs/roadmap.md)
