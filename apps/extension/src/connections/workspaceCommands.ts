import { mkdtemp, mkdir } from "node:fs/promises";
import { join } from "node:path";

import type { TableInfo } from "@datsumi/core";
import * as vscode from "vscode";

import { createSample, sampleQuery } from "../data/sample";
import type { ConnectionsTreeNode } from "../views/connections/ConnectionsTreeProvider";
import type { ConnectionManager } from "./ConnectionManager";

interface SavedQuery {
  collection: string;
  name: string;
  text: string;
  id: string;
}
function schemaText(tables: readonly TableInfo[]) {
  return tables
    .map((t) => {
      const title = [t.schema, t.name]
        .filter(Boolean)
        .map((name) => JSON.stringify(name))
        .join(".");
      const columns = t.columns.map(
        (c) =>
          "  " +
          JSON.stringify(c.name) +
          " " +
          c.type +
          (c.primaryKey ? " PRIMARY KEY #" + c.primaryKey : "") +
          (c.generated ? " GENERATED" : ""),
      );
      return [t.kind.toUpperCase() + " " + title, ...columns].join("\n");
    })
    .sort()
    .join("\n\n");
}
export function workspaceCommands(
  context: vscode.ExtensionContext,
  connections: ConnectionManager,
  choose: (node?: ConnectionsTreeNode, force?: boolean) => Promise<string | undefined>,
  openSql: (id: string, text: string) => Promise<void>,
  refresh: () => void,
) {
  const key = "datsumi.savedQueries";
  const saved = () => context.workspaceState.get<SavedQuery[]>(key, []);
  const pick = () =>
    vscode.window.showQuickPick(
      saved().map((q) => ({ label: q.name, description: q.collection, query: q })),
      { title: "Saved queries", matchOnDescription: true },
    );
  return {
    browseOnly: async (node?: ConnectionsTreeNode) => {
      const id = await choose(node);
      if (!id) return;
      const enabled = connections.viewText("browseOnly:" + id) === "yes";
      const action = enabled ? "Allow queries and edits" : "Enable browse-only mode";
      if (
        !(await vscode.window.showWarningMessage(
          action +
            " for " +
            connections.displayName(id) +
            "? This controls Datsumi commands only. Use database permissions for enforced read-only access.",
          { modal: true },
          action,
        ))
      )
        return;
      if (!enabled && ["open", "failed"].includes(await connections.transactionState(id)))
        throw new Error("Finish the transaction before enabling browse-only mode.");
      await connections.saveViewState("browseOnly:" + id, enabled ? undefined : "yes");
      refresh();
    },
    exploreSample: async () => {
      if (!vscode.workspace.isTrusted)
        throw new Error("Trust the workspace before creating a sample.");
      const root = (context.storageUri ?? context.globalStorageUri).fsPath;
      const existing = connections
        .all()
        .find((p) => p.id === context.workspaceState.get("datsumi.sampleId"));
      if (
        existing &&
        existing.driverId === "sqlite" &&
        existing.configuration.path === context.workspaceState.get("datsumi.samplePath")
      )
        return openSql(existing.id, sampleQuery);
      await mkdir(root, { recursive: true });
      const path = await createSample(await mkdtemp(join(root, "sample-")));
      const profile = await connections.addSqlite(path, false);
      await context.workspaceState.update("datsumi.samplePath", path);
      await context.workspaceState.update("datsumi.sampleId", profile.id);
      refresh();
      await openSql(profile.id, sampleQuery);
    },
    setGroup: async (node?: ConnectionsTreeNode) => {
      const id = await choose(node);
      if (!id) return;
      const group = await vscode.window.showInputBox({
        title: "Connection group",
        prompt: "Leave blank to move to the top level",
        value: connections.viewText("group:" + id),
        validateInput: (t) => (t.length > 80 ? "Use 80 characters or fewer." : undefined),
      });
      if (group === undefined) return;
      await connections.saveViewState("group:" + id, group.trim() || undefined);
      refresh();
    },
    compareSchemas: async () => {
      const left = await choose(undefined, true);
      if (!left) return;
      const right = await choose(undefined, true);
      if (!right) return;
      if (left === right) throw new Error("Select two different connections.");
      const docs = await Promise.all(
        [left, right].map(async (id) =>
          vscode.workspace.openTextDocument({
            content: schemaText(await connections.schema(id)),
            language: "plaintext",
          }),
        ),
      );
      await vscode.commands.executeCommand(
        "vscode.diff",
        docs[0]!.uri,
        docs[1]!.uri,
        connections.displayName(left) +
          " ↔ " +
          connections.displayName(right) +
          " · Table columns and keys",
      );
    },
    saveQuery: async () => {
      const editor = vscode.window.activeTextEditor;
      if (!editor || !["sql", "json"].includes(editor.document.languageId))
        throw new Error("Open a SQL or JSON query first.");
      const text = editor.document.getText(editor.selection.isEmpty ? undefined : editor.selection);
      if (!text.trim() || text.length > 100000) throw new Error("Select 1–100,000 characters.");
      const id = await choose();
      if (!id) return;
      const collection = (
        await vscode.window.showInputBox({ title: "Collection", value: "My queries" })
      )?.trim();
      if (!collection) return;
      const name = (
        await vscode.window.showInputBox({
          title: "Query name",
          prompt:
            "Saved as unencrypted workspace data until you delete it, independently of history.",
        })
      )?.trim();
      if (!name) return;
      const queries = saved();
      if (queries.some((q) => q.name === name && q.collection === collection))
        throw new Error("Choose a unique name in this collection.");
      queries.push({ id, text, collection, name });
      if (Buffer.byteLength(JSON.stringify(queries)) > 5242880)
        throw new Error("Saved queries exceed 5 MiB. Delete some first.");
      await context.workspaceState.update(key, queries);
    },
    openSavedQuery: async () => {
      const item = await pick();
      if (!item) return;
      const { id, text } = item.query;
      const target = connections.all().some((p) => p.id === id)
        ? id
        : await choose(undefined, true);
      if (target) await openSql(target, text);
    },
    deleteSavedQuery: async () => {
      const item = await pick();
      if (!item) return;
      if (
        await vscode.window.showWarningMessage(
          "Delete " + item.label + " from " + item.description + "?",
          { modal: true },
          "Delete",
        )
      )
        await context.workspaceState.update(
          key,
          saved().filter((q) => q.collection !== item.description || q.name !== item.label),
        );
    },
  };
}
