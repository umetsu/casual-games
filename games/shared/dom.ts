/** Validate selectors against real DOM types instead of asserting them. */
export function element<T extends Element>(
  root: ParentNode,
  selector: string,
  kind: { new (): T },
): T {
  const node = root.querySelector(selector);
  if (!(node instanceof kind)) throw new Error('Missing or incorrect element: ' + selector);
  return node;
}

export function elements<T extends Element>(
  root: ParentNode,
  selector: string,
  kind: { new (): T },
): T[] {
  return Array.from(root.querySelectorAll(selector), (node) => {
    if (!(node instanceof kind)) throw new Error('Incorrect element: ' + selector);
    return node;
  });
}

export function browserWindow(root: Document): Window {
  if (!root.defaultView) throw new Error('Document has no window');
  return root.defaultView;
}
