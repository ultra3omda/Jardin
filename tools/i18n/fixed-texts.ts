import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import ts from 'typescript';

/**
 * Finds the texts a person reads that are written in the code instead of the
 * files of texts, hence shown in French whatever the language chosen.
 */
export interface FixedText {
  line: number;
  text: string;
}

/** Same in every language, or never shown: names, units, headers of requests. */
const SAME_EVERYWHERE = new Set([
  'Klasso',
  'TND',
  'PDF',
  'CSV',
  'Excel',
  'Accept',
  'Authorization',
  'Bearer',
  'Content-Type',
  'Secure',
]);
/** Around a name: « — Klasso ». */
const PUNCTUATION_AROUND = /^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu;

/** What these are given is shown, or read aloud, even when it is a single word. */
const SHOWN =
  /^(label|title|subtitle|message|description|placeholder|hint|alt|failure|text|caption|aria-label|aria-description|accessibilityLabel|accessibilityHint)$|(Label|Title|Text|Message|Placeholder|Hint|Description)$/;

/** What these are given is for the browser. */
const FOR_THE_STYLE = /^(className|fontFamily)$/;

/** The first thing these are given is the name of a text. */
const TRANSLATES = /^(i18n\.)?t([A-Z]\w*)?(\.(rich|raw|has|markup))?$/;

/** What these are given is for developers. */
const FOR_DEVELOPERS =
  /^(Error|TypeError|reportError|logError|require|describe|it|test)$|^console\./;

const LETTERS = /\p{L}{2}/u;
const ACCENTED = /[àâçéèêëîïôùûüœæÀÂÇÉÈÊËÎÏÔÙÛÜŒÆ’«»…]/;
const CAPITALISED_WORD = /^\p{Lu}\p{Ll}{2,}$/u;
const SENTENCE = /^\p{Lu}[\p{Ll}']* \p{L}/u;
const SMALL_WORDS =
  /(^|[\s'])(le|la|les|un|une|des|du|de|et|ou|pour|par|avec|sans|votre|vos|aucun|aucune|est|sont|pas|dans|sur|qui|que|ce|cette|ces|au|aux|en)([\s'.,;:!?]|$)/i;

const nameOf = (node: ts.Node | undefined): string =>
  node && (ts.isIdentifier(node) || ts.isStringLiteral(node)) ? node.text : (node?.getText() ?? '');

/** The attribute, the property or the constant that receives this text. */
function receiverOf(node: ts.Node): string {
  let current: ts.Node = node;
  while (
    current.parent &&
    (ts.isConditionalExpression(current.parent) ||
      ts.isBinaryExpression(current.parent) ||
      ts.isParenthesizedExpression(current.parent) ||
      ts.isTemplateExpression(current.parent) ||
      ts.isTemplateSpan(current.parent) ||
      ts.isJsxExpression(current.parent))
  ) {
    current = current.parent;
  }
  const { parent } = current;
  if (ts.isJsxAttribute(parent) || ts.isPropertyAssignment(parent)) return nameOf(parent.name);
  if (ts.isVariableDeclaration(parent) || ts.isParameter(parent)) return nameOf(parent.name);
  return '';
}

/** A name that finds something (`{ 'Éveil scientifique': orange }`) is compared, not shown. */
function isNameOfProperty(node: ts.Node): boolean {
  const { parent } = node;
  return ts.isPropertyAssignment(parent) && parent.name === node;
}

const EQUALITIES = new Set([
  ts.SyntaxKind.EqualsEqualsEqualsToken,
  ts.SyntaxKind.ExclamationEqualsEqualsToken,
]);

/** A key that is pressed, a role: `event.key === 'Enter'`, `case 'PARENT':`. */
function isCompared({ parent }: ts.Node): boolean {
  if (ts.isCaseClause(parent)) return true;
  return ts.isBinaryExpression(parent) && EQUALITIES.has(parent.operatorToken.kind);
}

/** The name of a text, even put together: t(`${action}Done`). */
function isNameOfText(node: ts.Node): boolean {
  for (let current = node; !ts.isStatement(current); current = current.parent) {
    const { parent } = current;
    if (ts.isCallExpression(parent)) {
      return parent.arguments[0] === current && TRANSLATES.test(parent.expression.getText());
    }
  }
  return false;
}

/** `Button.displayName = 'Button'` */
function isNameOfComponent({ parent }: ts.Node): boolean {
  return ts.isBinaryExpression(parent) && parent.left.getText().endsWith('.displayName');
}

function isForDevelopers(node: ts.Node): boolean {
  if (isCompared(node) || isNameOfText(node) || isNameOfComponent(node)) return true;
  for (let current = node.parent; current; current = current.parent) {
    if (ts.isImportDeclaration(current) || ts.isExportDeclaration(current)) return true;
    if (ts.isTypeNode(current)) return true;
    if (
      (ts.isCallExpression(current) || ts.isNewExpression(current)) &&
      FOR_DEVELOPERS.test(current.expression.getText())
    ) {
      return true;
    }
    if (ts.isStatement(current)) return false;
  }
  return false;
}

/** Keys have their name on the keyboard: `<kbd>Ctrl K</kbd>`. */
function isOnTheKeyboard(node: ts.Node): boolean {
  for (let current = node.parent; current; current = current.parent) {
    if (ts.isJsxElement(current)) return current.openingElement.tagName.getText() === 'kbd';
  }
  return false;
}

function isRead(node: ts.Node, text: string): boolean {
  const words = text.trim();
  if (!LETTERS.test(words)) return false;
  if (SAME_EVERYWHERE.has(words.replace(PUNCTUATION_AROUND, ''))) return false;
  if (isOnTheKeyboard(node)) return false;
  if (ts.isJsxText(node)) return true;
  if (isForDevelopers(node) || isNameOfProperty(node)) return false;
  const receiver = receiverOf(node);
  if (FOR_THE_STYLE.test(receiver)) return false;
  if (SHOWN.test(receiver)) return !/^[a-z][\w.-]*$/.test(words);
  return (
    ACCENTED.test(words) ||
    CAPITALISED_WORD.test(words) ||
    SENTENCE.test(words) ||
    (words.includes(' ') && SMALL_WORDS.test(words))
  );
}

/** The texts of a source file (`.ts`, `.tsx`) that no translation can reach. */
export function fixedTextsOf(fileName: string, source: string): FixedText[] {
  const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true);
  const found: FixedText[] = [];
  const visit = (node: ts.Node): void => {
    if (
      ts.isJsxText(node) ||
      ts.isStringLiteral(node) ||
      ts.isNoSubstitutionTemplateLiteral(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddle(node) ||
      ts.isTemplateTail(node)
    ) {
      if (isRead(node, node.text)) {
        const { line } = file.getLineAndCharacterOfPosition(node.getStart(file));
        found.push({ line: line + 1, text: node.text.trim().replace(/\s+/g, ' ') });
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
}

const SOURCE = /\.tsx?$/;
const NEVER_SHOWN = /__tests__|test-utils|[\\/]locales[\\/]|\.(d|test|spec)\.tsx?$/;

/**
 * The files of an application that still hold such texts, named from its folder.
 * `allowed` names the files, or the folders, whose texts are right as they are.
 */
export function filesWithFixedTexts(
  app: string,
  folders: string[],
  allowed: string[],
): { file: string; texts: FixedText[] }[] {
  return folders
    .flatMap((folder) =>
      readdirSync(path.join(app, folder), { recursive: true, encoding: 'utf8' })
        .filter((file) => SOURCE.test(file) && !NEVER_SHOWN.test(file))
        .map((file) => path.join(folder, file).split(path.sep).join('/')),
    )
    .filter((file) => !allowed.some((name) => file === name || file.startsWith(`${name}/`)))
    .map((file) => ({
      file,
      texts: fixedTextsOf(file, readFileSync(path.join(app, file), 'utf8')),
    }))
    .filter(({ texts }) => texts.length > 0)
    .sort((a, b) => a.file.localeCompare(b.file, 'en'));
}
