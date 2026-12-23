import { selectAll } from "css-select";
import type { AnyNode, Document, Element } from "domhandler";
import { removeElement, textContent } from "domutils";
import { parse } from "parse5";
import { adapter } from "parse5-htmlparser2-tree-adapter";

// A small wrapper around the HTML parser: find elements, read attributes and text.

export function parseHtml(html: string): Document {
  return parse(html, { treeAdapter: adapter });
}

export function findAll(doc: Document, selector: string): Element[] {
  return selectAll<AnyNode, Element>(selector, doc);
}

export function findFirst(doc: Document, selector: string): Element | undefined {
  return findAll(doc, selector)[0];
}

/** An attribute of the first element matching the selector. */
export function attr(doc: Document, selector: string, name: string): string | undefined {
  return findFirst(doc, selector)?.attribs[name];
}

/** The combined text of every element given. */
export function textOf(elements: Element[]): string {
  return textContent(elements);
}

export function removeAll(doc: Document, selector: string) {
  for (const el of findAll(doc, selector)) removeElement(el);
}
