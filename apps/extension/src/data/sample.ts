import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

import { createSqlite } from "./sqliteFiles";

export const sampleQuery = `SELECT c.name, c.region, COUNT(o.id) AS orders,
       SUM(o.total) AS revenue
FROM customers AS c
JOIN orders AS o ON o.customer_id = c.id
GROUP BY c.id, c.name, c.region
ORDER BY revenue DESC;`;

export async function createSample(directory: string): Promise<string> {
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const path = join(directory, "Datsumi sample.sqlite");
  await createSqlite(path);
  const db = new DatabaseSync(path, { allowExtension: false });
  try {
    db.exec(`BEGIN;
 CREATE TABLE customers(id INTEGER PRIMARY KEY,name TEXT NOT NULL,region TEXT NOT NULL);
 CREATE TABLE orders(id INTEGER PRIMARY KEY,customer_id INTEGER NOT NULL REFERENCES customers(id),status TEXT,total REAL);
 INSERT INTO customers VALUES(1,'Ada','Berlin'),(2,'Mika','Tokyo'),(3,'Sam','Oslo'),(4,'Noor','Cairo');
 INSERT INTO orders VALUES(1,1,'shipped',45.50),(2,2,'paid',75),(3,1,'paid',99),(4,3,'shipped',120),(5,4,'pending',30);
 COMMIT;`);
  } finally {
    db.close();
  }
  return path;
}
