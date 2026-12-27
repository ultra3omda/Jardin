/**
 * Finds, in the source of a component, each font family that does not come from `useFace` or
 * `faceFor`: the Arabic faces do not reach it. Every place is judged by itself, so that one good
 * line does not cover for another of the same file.
 */
import ts from 'typescript';

const FAMILY = 'fontFamily';
/** They know the Arabic faces. */
const FACES = ['useFace', 'faceFor'];
/** The roles of the texts: a whole one, given to a style, brings its family with it. */
const ROLES = ['textVariants', 'arabicTextVariants'];

/** The value a name was given where the code at `from` can read it. */
function valueOf(name: string, from: ts.Node): ts.Expression | undefined {
  for (let scope: ts.Node | undefined = from.parent; scope; scope = scope.parent) {
    if (!ts.isBlock(scope) && !ts.isSourceFile(scope)) continue;
    const found = scope.statements
      .filter(ts.isVariableStatement)
      .flatMap(({ declarationList }) => [...declarationList.declarations])
      .find((declaration) => gives(declaration.name, name));
    if (found) return found.initializer;
  }
  return undefined;
}

function gives(binding: ts.BindingName, name: string): boolean {
  if (ts.isIdentifier(binding)) return binding.text === name;
  return binding.elements.some(
    (element) => ts.isBindingElement(element) && gives(element.name, name),
  );
}

function isFromAFace(value: ts.Expression | undefined, from: ts.Node): boolean {
  if (!value) return false;
  if (ts.isCallExpression(value)) return FACES.includes(value.expression.getText());
  if (ts.isPropertyAccessExpression(value)) return isFromAFace(value.expression, from);
  return ts.isIdentifier(value) && isFromAFace(valueOf(value.text, from), value);
}

/** A role taken whole. One of its values, or a name given to it, is judged where it is used. */
function isWholeRole(node: ts.Node): boolean {
  if (!ts.isPropertyAccessExpression(node) && !ts.isElementAccessExpression(node)) return false;
  if (!ROLES.includes(node.expression.getText())) return false;
  const { parent } = node;
  const isTakenApart = ts.isVariableDeclaration(parent) && ts.isObjectBindingPattern(parent.name);
  return !isTakenApart && !ts.isPropertyAccessExpression(parent);
}

function isByHand(node: ts.Node): boolean {
  if (ts.isShorthandPropertyAssignment(node)) {
    return node.name.text === FAMILY && !isFromAFace(valueOf(FAMILY, node), node);
  }
  if (ts.isPropertyAssignment(node)) {
    const isFamily = !ts.isComputedPropertyName(node.name) && node.name.text === FAMILY;
    return isFamily && !isFromAFace(node.initializer, node);
  }
  return isWholeRole(node);
}

/** The places of a source that set a family by hand, as they are written. */
export function familiesByHand(source: string): string[] {
  const file = ts.createSourceFile(
    'a.tsx',
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const places: string[] = [];
  const visit = (node: ts.Node): void => {
    if (isByHand(node)) places.push(node.getText());
    ts.forEachChild(node, visit);
  };
  visit(file);
  return places;
}
