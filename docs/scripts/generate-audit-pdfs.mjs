import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const docsDir = resolve(scriptDir, "..");

const chromeCandidates = [
  process.env.CHROME_PATH,
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  process.env.LOCALAPPDATA ? join(process.env.LOCALAPPDATA, "Microsoft\\Edge\\Application\\msedge.exe") : null,
].filter(Boolean);

const chrome = chromeCandidates.find((candidate) => existsSync(candidate));
if (!chrome) {
  throw new Error("No se encontró Chrome o Edge en esta máquina.");
}

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function inline(value) {
  return escapeHtml(value)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
}

function markdownToHtml(markdown, title) {
  const lines = markdown.split(/\r?\n/);
  const output = [];
  let paragraph = [];
  let list = null;
  let table = null;

  const flushParagraph = () => {
    if (paragraph.length) {
      output.push(`<p>${inline(paragraph.join(" "))}</p>`);
      paragraph = [];
    }
  };
  const flushList = () => {
    if (list) {
      output.push(`<ul>${list.map((item) => `<li>${inline(item)}</li>`).join("")}</ul>`);
      list = null;
    }
  };
  const flushTable = () => {
    if (table) {
      const rows = table.map((row) => row.split("|").slice(1, -1).map((cell) => cell.trim()));
      if (rows.length > 1 && /^[-: ]+$/.test(rows[1].join(""))) rows.splice(1, 1);
      output.push("<table>");
      output.push(`<thead><tr>${rows[0].map((cell) => `<th>${inline(cell)}</th>`).join("")}</tr></thead>`);
      if (rows.length > 1) {
        output.push(`<tbody>${rows.slice(1).map((row) => `<tr>${row.map((cell) => `<td>${inline(cell)}</td>`).join("")}</tr>`).join("")}</tbody>`);
      }
      output.push("</table>");
      table = null;
    }
  };

  for (const line of lines) {
    if (/^\|/.test(line)) {
      flushParagraph();
      flushList();
      if (!table) table = [];
      table.push(line);
      continue;
    }
    if (table) flushTable();

    if (/^# /.test(line)) {
      flushParagraph();
      flushList();
      output.push(`<h1>${inline(line.slice(2))}</h1>`);
    } else if (/^## /.test(line)) {
      flushParagraph();
      flushList();
      output.push(`<h2>${inline(line.slice(3))}</h2>`);
    } else if (/^### /.test(line)) {
      flushParagraph();
      flushList();
      output.push(`<h3>${inline(line.slice(4))}</h3>`);
    } else if (/^- /.test(line)) {
      flushParagraph();
      if (!list) list = [];
      list.push(line.slice(2));
    } else if (/^\d+\.\s/.test(line)) {
      flushParagraph();
      flushList();
      output.push(`<p>${inline(line)}</p>`);
    } else if (line.trim()) {
      if (list) flushList();
      paragraph.push(line.trim());
    } else {
      flushParagraph();
      flushList();
    }
  }

  flushParagraph();
  flushList();
  flushTable();

  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(title)}</title>
  <style>
    @page { size: A4; margin: 18mm; }
    body { font-family: Arial, sans-serif; color: #1f2937; line-height: 1.45; font-size: 11pt; }
    h1 { color: #0f4c81; border-bottom: 3px solid #0f4c81; padding-bottom: 8px; }
    h2 { color: #0f4c81; margin-top: 18px; }
    code { background: #eef2f7; padding: 1px 4px; border-radius: 3px; }
    table { width: 100%; border-collapse: collapse; margin: 10px 0; }
    th, td { border: 1px solid #cbd5e1; padding: 6px; vertical-align: top; }
    th { background: #e8f1f8; }
    ul { margin-top: 4px; }
  </style>
</head>
<body>${output.join("\n")}</body>
</html>`;
}

const documents = [
  ["auditoria-ramas-y-chat.md", "auditoria-ramas-y-chat-tecnica.pdf", "Auditoría técnica de ramas y chat"],
  ["auditoria-ramas-y-chat-usuario.md", "auditoria-ramas-y-chat-usuario.pdf", "Auditoría de ramas y chat"],
];

mkdirSync(docsDir, { recursive: true });

for (const [markdownName, pdfName, title] of documents) {
  const markdownPath = join(docsDir, markdownName);
  const htmlPath = join(docsDir, `.${markdownName}.html`);
  const pdfPath = join(docsDir, pdfName);
  writeFileSync(htmlPath, markdownToHtml(readFileSync(markdownPath, "utf8"), title), "utf8");

  const result = spawnSync(chrome, [
    "--headless",
    "--disable-gpu",
    "--no-sandbox",
    `--print-to-pdf=${pdfPath}`,
    `file://${htmlPath.replace(/\\/g, "/")}`,
  ], { encoding: "utf8", timeout: 120000 });

  if (result.status !== 0) {
    throw new Error(`No se pudo generar ${pdfName}: ${result.stderr || result.stdout}`);
  }
  unlinkSync(htmlPath);
  console.log(`Generado ${pdfName}`);
}
