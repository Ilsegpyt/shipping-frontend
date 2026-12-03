// Shared helpers for the FCL (Ocean Transport) safety-net harness.
// Parses every .js/.jsx file under the OceanTransport folder with espree (ships with eslint)
// and builds an inventory that survives files being split/moved inside the folder.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, relative, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as espree from 'espree';

export const HARNESS_DIR = dirname(fileURLToPath(import.meta.url));
export const REPO = resolve(HARNESS_DIR, '..', '..');
// FCL_DIR / SNAP_DIR env overrides exist only for self-testing the harness on a modified copy.
export const FCL_DIR = process.env.FCL_DIR || join(REPO, 'src', 'pages', 'internal', 'operations', 'OceanTransport');
export const SNAP_DIR = process.env.FCL_SNAP_DIR || join(HARNESS_DIR, 'snapshots');

export const sha = (s) => createHash('sha1').update(s).digest('hex').slice(0, 12);
export const rel = (p) => relative(FCL_DIR, p).replace(/\\/g, '/');

export function listSourceFiles(dir = FCL_DIR) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...listSourceFiles(p));
    else if (/\.(js|jsx)$/.test(name)) out.push(p);
  }
  return out.sort();
}

export function parseFile(path) {
  const code = readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
  const ast = espree.parse(code, {
    ecmaVersion: 'latest',
    sourceType: 'module',
    ecmaFeatures: { jsx: true },
    range: true,
    loc: true,
  });
  return { code, ast };
}

export function walk(node, visit, parent = null) {
  if (!node || typeof node.type !== 'string') return;
  if (visit(node, parent) === false) return;
  for (const key of Object.keys(node)) {
    if (key === 'parent' || key === 'loc' || key === 'range') continue;
    const v = node[key];
    if (Array.isArray(v)) v.forEach((c) => c && typeof c.type === 'string' && walk(c, visit, node));
    else if (v && typeof v.type === 'string') walk(v, visit, node);
  }
}

const isFnLike = (n) => n && /^(ArrowFunctionExpression|FunctionExpression)$/.test(n.type);
// const x = useCallback(() => ..., deps) / React.memo(function X(){}) / useMemo(() => ...)
const unwrapFn = (n) => {
  if (isFnLike(n)) return n;
  if (n && n.type === 'CallExpression' && n.arguments.some(isFnLike)) return n.arguments.find(isFnLike);
  return null;
};

const jsxName = (n) => {
  if (!n) return '?';
  if (n.type === 'JSXIdentifier') return n.name;
  if (n.type === 'JSXMemberExpression') return `${jsxName(n.object)}.${jsxName(n.property)}`;
  return '?';
};

function referencedFns(expr) {
  // Names a JSX event prop points at: onClick={handleX} -> handleX ; onClick={() => handleX(a)} -> handleX
  if (!expr) return [];
  if (expr.type === 'Identifier') return [expr.name];
  if (expr.type === 'MemberExpression' && !expr.computed) return [`${expr.object.name || '?'}.${expr.property.name}`];
  const names = new Set();
  walk(expr, (n) => {
    if (n.type === 'CallExpression') {
      if (n.callee.type === 'Identifier') names.add(n.callee.name);
      else if (n.callee.type === 'MemberExpression' && !n.callee.computed && n.callee.property.type === 'Identifier'
        && n.callee.object.type === 'Identifier') names.add(`${n.callee.object.name}.${n.callee.property.name}`);
    }
  });
  return [...names].sort();
}

const bump = (obj, k, by = 1) => { obj[k] = (obj[k] || 0) + by; };

/** Build the folder inventory. File locations are kept only as info; comparisons are location-independent. */
export function buildInventory() {
  const inv = {
    files: {},            // rel path -> line count (info only)
    topLevel: {},         // name -> { hash, file, line }  (exact source text of top-level declarations)
    functions: {},        // name -> count of named function/handler declarations at any depth
    serviceCalls: {},     // "operationsService.fnName" -> call-site count
    jsxWiring: {},        // "Element.onX -> handler" -> count
    literals: {},         // UI string literal / JSX text -> count
    where: {},            // name -> "file:line" (first declaration; for the map / reports)
  };
  for (const file of listSourceFiles()) {
    const { code, ast } = parseFile(file);
    const r = rel(file);
    inv.files[r] = code.split('\n').length;

    // imports from services/* : local name -> "service.importedName"
    const svc = {};
    for (const node of ast.body) {
      if (node.type === 'ImportDeclaration' && /\/services\//.test(node.source.value)) {
        const svcName = node.source.value.split('/').pop().replace(/\.js$/, '');
        for (const s of node.specifiers) {
          if (s.type === 'ImportSpecifier') svc[s.local.name] = `${svcName}.${s.imported.name}`;
          else svc[s.local.name] = `${svcName}.*`;
        }
      }
    }

    // top-level declarations with exact text
    for (const node of ast.body) {
      const decl = node.type.startsWith('Export') && node.declaration ? node.declaration : node;
      const text = code.slice(node.range[0], node.range[1]);
      const add = (name) => {
        if (inv.topLevel[name]) name = `${name}@${r}`; // same name in two files (e.g. local helpers)
        inv.topLevel[name] = { hash: sha(text), file: r, line: node.loc.start.line };
      };
      if (decl.type === 'VariableDeclaration') decl.declarations.forEach((d) => d.id.name && add(d.id.name));
      else if ((decl.type === 'FunctionDeclaration' || decl.type === 'ClassDeclaration') && decl.id) add(decl.id.name);
      else if (node.type === 'ExportDefaultDeclaration' && decl.type !== 'FunctionDeclaration') add(`default@${r}`);
    }

    walk(ast, (n, parent) => {
      if (n.type === 'ImportDeclaration' || (n.type === 'Literal' && parent && /^Export(Named|All)Declaration$/.test(parent.type))) return false;
      // named functions at any depth
      let name = null;
      if (n.type === 'FunctionDeclaration' && n.id) name = n.id.name;
      if (n.type === 'VariableDeclarator' && n.id.type === 'Identifier' && unwrapFn(n.init)) name = n.id.name;
      if (name) {
        bump(inv.functions, name);
        if (!inv.where[name]) inv.where[name] = `${r}:${n.loc.start.line}`;
      }
      // service call sites
      if (n.type === 'CallExpression' && n.callee.type === 'Identifier' && svc[n.callee.name]) {
        bump(inv.serviceCalls, svc[n.callee.name]);
        const key = svc[n.callee.name];
        inv.where[key] = inv.where[key] ? inv.where[key] : `${r}:${n.loc.start.line}`;
      }
      // JSX event wiring: <button onClick={handleX}> -> "button.onClick -> handleX"
      if (n.type === 'JSXOpeningElement') {
        const el = jsxName(n.name);
        for (const a of n.attributes) {
          if (a.type !== 'JSXAttribute' || a.name.type !== 'JSXIdentifier' || !/^on[A-Z]/.test(a.name.name)) continue;
          if (!a.value || a.value.type !== 'JSXExpressionContainer') continue;
          const fns = referencedFns(a.value.expression);
          bump(inv.jsxWiring, `${el}.${a.name.name} -> ${fns.join(',') || '(inline)'}`);
        }
      }
      // UI text
      if (n.type === 'JSXText') {
        const t = n.value.replace(/\s+/g, ' ').trim();
        if (t && /[A-Za-z؀-ۿ]/.test(t)) bump(inv.literals, t);
      }
      if (n.type === 'Literal' && typeof n.value === 'string' && /[A-Za-z؀-ۿ]/.test(n.value) && n.value.length > 1) {
        bump(inv.literals, n.value);
      }
      if (n.type === 'TemplateElement') {
        const t = n.value.cooked;
        if (t && /[A-Za-z؀-ۿ]/.test(t) && t.trim().length > 1) bump(inv.literals, t);
      }
    });
  }
  // stable key order
  for (const k of Object.keys(inv)) inv[k] = Object.fromEntries(Object.entries(inv[k]).sort(([a], [b]) => a.localeCompare(b)));
  return inv;
}

export function writeJson(path, data) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(data, null, 2) + '\n', 'utf8');
}
export function readJson(path) {
  return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null;
}
