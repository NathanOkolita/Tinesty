const fs = require("node:fs");
const path = require("node:path");
const yaml = require("js-yaml");

for (const filename of process.argv.slice(2)) {
  const source = fs.readFileSync(filename, "utf8");
  const documents = [];
  yaml.loadAll(source, (document) => {
    if (document) documents.push(document);
  });
  if (documents.length === 0) throw new Error(`${filename}: no YAML documents`);
  for (const [index, document] of documents.entries()) {
    if (!document.apiVersion || !document.kind || !document.metadata?.name) {
      throw new Error(`${filename} document ${index + 1}: missing Kubernetes identity`);
    }
  }
  process.stdout.write(`${path.basename(filename)}: ${documents.length} documents\n`);
}
