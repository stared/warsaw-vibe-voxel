import { track } from './stats';
import { $, el } from './util';

export interface SearchItem {
  name: string;
  kind: string;
  alt?: string;
  featured?: boolean;
  go: () => void;
}

interface Indexed extends SearchItem { key: string; order: number }

// diacritics optional: "zlota" finds "Złota"
const fold = (s: string) => s.toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[̀-ͯ]/g, '');

// type-ahead over views, landmarks and named OSM places; ↑/↓ move, Enter goes, Esc clears
export class PlaceSearch {
  readonly input: HTMLInputElement;
  private readonly list: HTMLOListElement;
  private items: Indexed[] = [];
  private hits: Indexed[] = [];
  private emptyMessage = 'Loading more places…';
  private sel = 0;

  constructor(host: HTMLElement, placeholder: string, private readonly max = 12) {
    const box = el('div', 'search', `<input type="text" spellcheck="false" autocomplete="off" aria-label="Search Warsaw" role="combobox" aria-controls="places" aria-autocomplete="list" aria-expanded="false"><button class="x" aria-label="Clear search">✕</button><ol id="places" role="listbox" aria-label="Places"></ol>`, host);
    this.input = $<HTMLInputElement>('input', box);
    this.input.placeholder = placeholder;
    this.list = $<HTMLOListElement>('ol', box);
    // Keep focus while pressing a result. A touch scroll must not select it.
    box.addEventListener('mousedown', e => {
      if ((e.target as Element).closest('li, button')) e.preventDefault();
    });
    this.input.addEventListener('input', () => { this.sel = 0; this.list.scrollTop = 0; this.render(); });
    this.input.addEventListener('focus', () => this.render());
    this.input.addEventListener('blur', () => {
      this.list.replaceChildren();
      this.input.setAttribute('aria-expanded', 'false');
      this.input.removeAttribute('aria-activedescendant');
    });
    $('.x', box).addEventListener('click', () => { this.input.value = ''; this.sel = 0; this.input.focus(); this.render(); });
    this.input.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'ArrowDown') { this.move(1); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { this.move(-1); e.preventDefault(); }
      else if (e.key === 'Enter' && this.hits[this.sel]) this.pick(this.hits[this.sel]);
      else if (e.key === 'Enter') track('search', { name: null });
      else if (e.key === 'Escape') { this.input.value = ''; this.input.blur(); }
    });
    this.input.addEventListener('keyup', (e) => e.stopPropagation());
  }

  // one entry per name: the first (a view or landmark) wins and takes the others' alternative names
  setItems(items: SearchItem[], status: 'loading' | 'ready' | 'offline') {
    this.emptyMessage = status === 'loading' ? 'Loading more places…' :
      status === 'offline' ? 'Only landmarks are available. Reload the map to search all places.' :
      'No matches. Try a street or building name.';
    const first = new Map<string, SearchItem & { alts: string[] }>();
    for (const it of items) {
      const k = fold(it.name), f = first.get(k);
      if (f) f.alts.push(it.alt ?? '', it.kind);
      else first.set(k, { ...it, alts: [it.alt ?? '', it.kind] });
    }
    this.items = [...first.values()].map((it, i) => ({ ...it, key: fold(`${it.name} ${it.alts.join(' ')}`), order: i }));
    if (this.input === document.activeElement) this.render();
  }

  private move(d: number) {
    if (!this.hits.length) return;
    this.sel = Math.min(Math.max(this.sel + d, 0), this.hits.length - 1);
    this.render();
    this.list.children[this.sel]?.scrollIntoView({ block: 'nearest' });
  }

  // every word must appear, in any order; whole-name and word-start matches first
  private find(q: string) {
    q = fold(q.trim());
    if (!q) return this.items.filter((it) => it.featured).slice(0, this.max);
    const words = q.split(/\s+/), out: [number, Indexed][] = [];
    for (const it of this.items) {
      if (!words.every((w) => it.key.includes(w))) continue;
      const i = it.key.indexOf(q), j = it.key.indexOf(words[0]);
      // A featured word match like Warszawa Centralna should beat a longer
      // prefix such as Centralna Biblioteka, while exact names always win.
      const word = i > 0 && it.key[i - 1] === ' ';
      const rank = fold(it.name) === q ? -1 : i === 0 || (it.featured && word) ? 0 : word ? 1 : j === 0 ? 2 : 3;
      out.push([rank * 1e5 + it.order, it]);
    }
    return out.sort((a, b) => a[0] - b[0]).slice(0, this.max).map((r) => r[1]);
  }

  private render() {
    this.hits = this.find(this.input.value);
    this.sel = Math.min(this.sel, Math.max(0, this.hits.length - 1));
    this.input.setAttribute('aria-expanded', 'true');
    this.input.removeAttribute('aria-activedescendant');
    this.list.replaceChildren();
    if (!this.hits.length && this.input.value.trim()) {
      const row = el('li', 'none', '', this.list);
      row.setAttribute('role', 'option');
      row.setAttribute('aria-disabled', 'true');
      row.textContent = this.emptyMessage;
      return;
    }
    this.hits.forEach((it, i) => {
      const row = el('li', i === this.sel ? 'sel' : '', '', this.list);
      row.dataset.i = String(i);
      row.id = 'place-' + i;
      row.setAttribute('role', 'option');
      row.setAttribute('aria-selected', String(i === this.sel));
      if (i === this.sel) this.input.setAttribute('aria-activedescendant', row.id);
      el('span', '', '', row).textContent = it.name;
      el('em', '', '', row).textContent = it.kind === 'yes' ? '' : it.kind.replaceAll('_', ' ');
      row.addEventListener('click', () => this.pick(it));
    });
  }

  private pick(it: SearchItem) {
    this.list.innerHTML = '';
    this.input.value = '';
    this.input.blur();
    track('search', { kind: it.kind });
    it.go();
  }
}
