import { icon } from './icons.js';
import { href } from './router.js';

export const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, symbol => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[symbol]);

export function button(label, action, { symbol, className = 'button secondary', value, extra = '' } = {}) {
  const title = label ? `<span>${escapeHtml(label)}</span>` : '';
  return `<button type="button" class="${className}" data-action="${action}"${value === undefined ? '' : ` data-value="${escapeHtml(value)}"`} ${extra}>${symbol ? icon(symbol) : ''}${title}</button>`;
}

export function link(label, path, { symbol, end, className = 'button secondary', extra = '' } = {}) {
  return `<a class="${className}" href="${href(path)}" data-route="${path}" ${extra}>${symbol ? icon(symbol) : ''}<span>${escapeHtml(label)}</span>${end ? icon(end) : ''}</a>`;
}

export function segment(label, action, options, active) {
  return `<div class="segment" role="group" aria-label="${escapeHtml(label)}">${options.map(([value, text]) =>
    button(text, action, { value, className: 'segment-item', extra: `aria-pressed="${active === value}"` })
  ).join('')}</div>`;
}

export function disclosure(id, label, body, open, openLabel = label) {
  return `<details class="disclosure" data-block="${id}" ${open ? 'open' : ''}>
    <summary><span class="when-closed">${escapeHtml(label)}</span><span class="when-open">${escapeHtml(openLabel)}</span>${icon('chevron-down')}</summary>
    <div class="disclosure-body">${body}</div></details>`;
}

export function figure(asset, lang) {
  return `<figure class="photo photo-${asset.id}">
    <button type="button" class="photo-button" data-action="photo" data-value="${asset.id}" aria-describedby="caption-${asset.id}">
      <img src="./${asset.image}" alt="${escapeHtml(asset.alt[lang])}" width="540" height="720" decoding="async">
    </button>
    <figcaption id="caption-${asset.id}">${escapeHtml(asset.caption[lang])}</figcaption>
  </figure>`;
}
