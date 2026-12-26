const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { mkdirSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const { DatabaseSync } = require("node:sqlite");
const vscode = require("vscode");
const { connect, delay } = require("./cdp.cjs");

exports.run = async () => {
  assert.equal(
    process.platform,
    "linux",
    "Automatic full-window capture requires Linux/X11 and ImageMagick import",
  );
  const extension = vscode.extensions.getExtension("philipp-manhart.datsumi");
  await extension.activate();
  await vscode.workspace
    .getConfiguration("window")
    .update("title", "Datsumi — Store analytics", vscode.ConfigurationTarget.Global);
  const path = join(process.env.DATSUMI_TEST_DIRECTORY, "workspace", "Store.sqlite");
  const db = new DatabaseSync(path);
  db.exec(`CREATE TABLE customers(id INTEGER PRIMARY KEY,name TEXT,email TEXT,region TEXT);
CREATE TABLE orders(id INTEGER PRIMARY KEY,customer_id INTEGER REFERENCES customers(id),status TEXT,total REAL);
CREATE TABLE products(id INTEGER PRIMARY KEY,name TEXT,price REAL);
CREATE TABLE order_items(order_id INTEGER REFERENCES orders(id),product_id INTEGER REFERENCES products(id),quantity INTEGER,PRIMARY KEY(order_id,product_id));
INSERT INTO customers VALUES(1,'Alex Morgan','alex@example.com','Europe'),(2,'Sam Rivera','sam@example.com','Americas'),(3,'Jordan Lee','jordan@example.com','Asia');
INSERT INTO orders VALUES(1,1,'paid',149.50),(2,1,'shipped',79.00),(3,2,'paid',219.90),(4,3,'pending',42.00);
INSERT INTO customers VALUES(4,'Rin Ito','rin@example.com','Asia'),(5,'Sofia Silva','sofia@example.com','Americas'),(6,'Leila Noor','leila@example.com','Europe');
INSERT INTO orders VALUES(5,4,'paid',328.00),(6,5,'paid',192.00),(7,6,'paid',87.50),(8,4,'shipped',91.00),(9,2,'paid',24.10);
INSERT INTO products VALUES(1,'Keyboard',79.00),(2,'Monitor',219.90);
INSERT INTO order_items VALUES(1,1,1),(2,1,1),(3,2,1);`);
  db.close();
  vscode.window.showQuickPick = async (items) => (await items)[0];
  const profile = await vscode.commands.executeCommand("datsumi.openSqlite", vscode.Uri.file(path));
  await vscode.commands.executeCommand("datsumi.connections.focus");
  await vscode.commands.executeCommand("workbench.action.closeAuxiliaryBar");
  await vscode.commands.executeCommand("datsumi.connections.focus");
  await vscode.commands.executeCommand("list.focusFirst");
  await vscode.commands.executeCommand("list.expand");
  const sqlPath = join(process.env.DATSUMI_TEST_DIRECTORY, "workspace", "customer-revenue.sql");
  writeFileSync(
    sqlPath,
    `SELECT c.name, c.region,
       COUNT(o.id) AS orders,
       ROUND(SUM(o.total), 2) AS revenue
FROM customers AS c
JOIN orders AS o ON o.customer_id = c.id
GROUP BY c.id
ORDER BY revenue DESC;`,
  );
  await vscode.window.showTextDocument(await vscode.workspace.openTextDocument(sqlPath));
  await vscode.commands.executeCommand("datsumi.runQuery");
  await vscode.commands.executeCommand("datsumi.queryResults.focus");
  const cdp = await connect(Number(process.env.DATSUMI_TEST_DEBUG_PORT));
  const workbench = await cdp.find('Boolean(document.querySelector(".part.panel"))');
  const mid = Math.round(await cdp.evaluate(workbench, "window.innerHeight * 0.46"));
  const sash = await cdp.evaluate(
    workbench,
    `(()=>{
    const panel=document.querySelector('.part.panel').getBoundingClientRect();
    return [...document.querySelectorAll('.monaco-sash.horizontal')].map(s=>s.getBoundingClientRect()).filter(r=>r.width>200 && r.height>0).sort((a,b)=>Math.abs(a.top-panel.top)-Math.abs(b.top-panel.top)).map(r=>({x:r.left+r.width/2,y:r.top+r.height/2}))[0];
  })()`,
  );
  assert.ok(sash, "Find the real panel resize handle");
  await cdp.call(
    "Input.dispatchMouseEvent",
    { type: "mouseMoved", x: sash.x, y: sash.y },
    workbench,
  );
  await cdp.call(
    "Input.dispatchMouseEvent",
    { type: "mousePressed", x: sash.x, y: sash.y, button: "left", clickCount: 1 },
    workbench,
  );
  await cdp.call(
    "Input.dispatchMouseEvent",
    { type: "mouseMoved", x: sash.x, y: mid, button: "left", buttons: 1 },
    workbench,
  );
  await cdp.call(
    "Input.dispatchMouseEvent",
    { type: "mouseReleased", x: sash.x, y: mid, button: "left", clickCount: 1 },
    workbench,
  );
  await vscode.commands.executeCommand("notifications.clearAll");
  await delay(1200);
  const ids =
    execFileSync("xprop", ["-root", "_NET_CLIENT_LIST"], { encoding: "utf8" }).match(
      /0x[0-9a-f]+/g,
    ) || [];
  const matches = ids.filter((id) =>
    execFileSync("xprop", ["-id", id, "_NET_WM_NAME"], { encoding: "utf8" }).includes(
      "Datsumi — Store analytics",
    ),
  );
  assert.equal(matches.length, 1, "Capture only the isolated synthetic-data window");
  const output = process.env.DATSUMI_TEST_CAPTURE_DIR;
  mkdirSync(output, { recursive: true });
  const capture = (name) => execFileSync("import", ["-window", matches[0], join(output, name)]);
  capture("query-results.png");
  const frames = [];
  const frame = (duration) => {
    const file = join(process.env.DATSUMI_TEST_DIRECTORY, "frame-" + frames.length + ".png");
    execFileSync("import", ["-window", matches[0], "-resize", "1200x", file]);
    frames.push("-delay", String(duration), file);
  };
  const save = (name) => {
    execFileSync("magick", [
      ...frames,
      "-loop",
      "0",
      "-layers",
      "Optimize",
      join(output, name + ".gif"),
    ]);
    frames.length = 0;
  };
  const enterText = async (session, selector, values) => {
    // oxlint-disable-next-line no-await-in-loop -- Render each typed character before recording the next one.
    for (const text of values) {
      await cdp.evaluate(
        session,
        `(()=>{const input=document.querySelector('${selector}');input.focus();Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,${JSON.stringify(text)});input.dispatchEvent(new Event('input',{bubbles:true}));})()`,
      );
      await delay(240);
      frame(text === values.at(-1) ? 155 : 28);
    }
  };
  const grid = await cdp.find('Boolean(document.querySelector(".captured-search"))');
  frame(185);
  await cdp.evaluate(grid, 'document.querySelector("th .sort-column").click()');
  await delay(450);
  frame(105);
  await enterText(grid, ".captured-search", ["A", "Am", "Ame", "Americas"]);
  await enterText(grid, ".captured-search", [""]);
  save("demo");
  await vscode.commands.executeCommand("workbench.action.closePanel");
  await vscode.commands.executeCommand("datsumi.openTable", {
    connectionId: profile.id,
    resource: { id: JSON.stringify(["table", "customers"]), kind: "table", label: "customers" },
  });
  try {
    const table = await cdp.find(
      'Boolean(document.querySelector("[role=grid]")) && !document.querySelector("[role=tablist]")',
    );
    await delay(700);
    await vscode.commands.executeCommand("notifications.clearAll");
    frame(135);
    await cdp.evaluate(
      table,
      `document.querySelector('td[data-row="0"][data-column="1"]').dispatchEvent(new MouseEvent('dblclick',{bubbles:true}))`,
    );
    await delay(250);
    frame(75);
    await enterText(table, ".inline-cell-editor", ["Alex ", "Alex C", "Alex Ch", "Alex Chen"]);
    await cdp.press(table, "Enter", "Enter", 13);
    await delay(400);
    frame(120);
    await cdp.evaluate(
      table,
      `[...document.querySelectorAll('button')].find(button=>button.textContent.trim()==='Review SQL').click()`,
    );
    await delay(1200);
    capture("review-changes.png");
    frame(290);
    save("review-edits");
    await cdp.evaluate(
      table,
      `[...document.querySelectorAll('button')].find(button=>button.textContent.trim()==='Discard').click()`,
    );

    await vscode.commands.executeCommand("datsumi.showRelationships", { connectionId: profile.id });
    await vscode.commands.executeCommand("notifications.clearAll");
    await delay(2500);
    capture("relationships.png");
    const graph = await cdp.find('Boolean(document.querySelector(".schema-graph"))');
    frame(210);
    await enterText(graph, ".graph-toolbar input", ["c", "cu", "cust"]);
    await cdp.evaluate(
      graph,
      `[...document.querySelectorAll("button")].find(b=>b.textContent.trim()==="customers").click()`,
    );
    await delay(600);
    frame(240);
    await cdp.evaluate(graph, `document.querySelector('[aria-label="Zoom in"]').click()`);
    await delay(350);
    frame(160);
    save("relationships");
  } finally {
    cdp.close();
  }
  const original = new DatabaseSync(path, { readOnly: true });
  assert.equal(
    original.prepare("SELECT name FROM customers WHERE id=1").get().name,
    "Alex Morgan",
    "Screenshots never commit the staged sample edit",
  );
  original.close();
  writeFileSync(join(process.env.DATSUMI_TEST_DIRECTORY, "screenshots.passed"), "ok");
};
