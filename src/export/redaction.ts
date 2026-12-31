import type { DocumentModel } from '../core/schema';

export function sanitizeForExport(doc: DocumentModel): DocumentModel {
  const copy: DocumentModel = structuredClone(doc);
  copy.flows = copy.flows.map(f => {
    const tmp = document.createElement('div');
    tmp.innerHTML = f.html;
    for (const id of f.redactIds ?? []) {
      tmp.querySelectorAll(`[data-redact-id="${CSS.escape(id)}"]`).forEach(el => {
        el.textContent = '█'.repeat(Math.max(3, (el.textContent || '').length));
        el.setAttribute('data-redacted', '1');
      });
    }
    return { ...f, html: tmp.innerHTML };
  });
  for (const secId of Object.keys(copy.layersBySection)) {
    copy.layersBySection[secId] = copy.layersBySection[secId].map(layer =>
      layer.redacted
        ? { ...layer, type: 'rect', payload: {}, style: { ...layer.style, fill: '#000000', stroke: 'none', opacity: 1 } }
        : layer
    );
  }
  return copy;
}
