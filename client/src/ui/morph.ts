/** Changes only what differs, so that buttons, focus and scrolling survive live updates. */
export function morph(el: Element, html: string) {
  const t = document.createElement('template'); t.innerHTML = html; children(el, t.content);
}
function children(now: Node, next: Node) {
  const want = [...next.childNodes]; let have = now.firstChild;
  for (const n of want) {
    if (!have) { now.appendChild(n); continue; }
    const after: ChildNode | null = have.nextSibling;
    if (have.nodeType !== n.nodeType || have.nodeName !== n.nodeName) now.replaceChild(n, have);
    else if (n instanceof Element) {
      const e = have as Element;
      for (const a of [...e.attributes]) if (!n.hasAttribute(a.name)) e.removeAttribute(a.name);
      for (const a of n.attributes) if (e.getAttribute(a.name) !== a.value) e.setAttribute(a.name, a.value);
      if (e instanceof HTMLInputElement) { if (document.activeElement !== e && e.value !== (n.getAttribute('value') ?? '')) e.value = n.getAttribute('value') ?? ''; }
      else children(e, n);
    } else if (have.nodeValue !== n.nodeValue) have.nodeValue = n.nodeValue;
    have = after;
  }
  while (have) { const after: ChildNode | null = have.nextSibling; now.removeChild(have); have = after; }
}
