import { PlaceSearch } from './search';
import { dateOf } from './sun';
import { $, coarsePointer, el } from './util';

const hhmm = (h: number) => { const m = Math.round(h * 60); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
const dayMonth = (d: number) => dateOf(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

interface SliderSpec {
  name: string;
  min: number;
  max: number;
  step: number;
  marks: Record<string, number>;
  near: number;
  log: boolean;
  shift?: number; // a log scale of v + shift, for a range reaching zero or below
  show: (v: number) => string;
  onInput: (v: number) => void;
  onChange?: (v: number) => void;
}

class Slider {
  readonly input: HTMLInputElement;
  private readonly val: HTMLElement;
  private readonly toPos: (v: number) => number;
  private readonly fromPos: (x: number) => number;

  constructor(host: HTMLElement, private readonly spec: SliderSpec) {
    const { min, max, step, log, shift = 0 } = spec;
    this.toPos = log ? (v) => Math.log(v + shift) : (v) => v;
    this.fromPos = log ? (x) => Math.round((Math.exp(x) - shift) / step) * step : (x) => x;
    const range = log ? `min="${this.toPos(min)}" max="${this.toPos(max)}" step="0.001"` : `min="${min}" max="${max}" step="${step}"`;
    const row = el('label', 'row', `<span class="val"></span><span class="track"><input type="range" ${range}></span>`, host);
    this.input = $<HTMLInputElement>('input', row);
    this.input.setAttribute('aria-label', spec.name);
    this.val = $('.val', row);
    this.input.addEventListener('input', () => {
      const v = this.fromPos(+this.input.value);
      this.show(v);
      spec.onInput(v);
    });
    this.input.addEventListener('change', () => spec.onChange?.(this.fromPos(+this.input.value)));
    this.input.addEventListener('keydown', (e) => { if (/^(Arrow|Page|Home|End)/.test(e.key)) e.stopPropagation(); }); // the walk keys still walk
  }

  set(v: number) {
    this.input.value = String(this.toPos(v));
    this.show(v);
  }

  private show(v: number) {
    const { marks, near } = this.spec;
    const mark = Object.keys(marks).filter((k) => Math.abs(marks[k] - v) <= near).sort((a, b) => Math.abs(marks[a] - v) - Math.abs(marks[b] - v))[0];
    this.input.setAttribute('aria-valuetext', [this.spec.show(v), mark].filter(Boolean).join(', '));
    this.val.innerHTML = `${this.spec.show(v)}${mark ? ` <span class="mark">${mark}</span>` : ''}`;
  }

  setMarks(marks: Record<string, number>) { this.spec.marks = marks; }
  get value() { return this.fromPos(+this.input.value); }
}

const choices = (cls: string, label: string, names: string[], host: HTMLElement) =>
  el('div', `row ${cls}`, `<span class="val">${label}</span><span class="choices">${names.map((n) => `<button data-v="${n}">${n}</button>`).join('')}</span>`, host);

export class Bar {
  readonly el = el('div', '');
  readonly search: PlaceSearch;
  readonly walk: HTMLButtonElement;
  readonly river: Slider;
  private readonly time: Slider;
  private readonly date: Slider;
  private readonly sky: HTMLElement;

  constructor({ days, weathers, river, onDay, onDayEnd, onHour, onWeather, onRiver }: {
    days: Record<string, number>;
    weathers: string[];
    river: Record<string, number>;
    onDay: (d: number) => void;
    onDayEnd: (d: number) => void;
    onHour: (h: number) => void;
    onWeather: (w: string) => void;
    onRiver: (cm: number) => void;
  }) {
    this.el.id = 'bar';
    this.search = new PlaceSearch(this.el, 'Search Warsaw or choose a view');
    const tools = el('div', 'tools', `
      <button aria-controls="scene" aria-expanded="false">Time &amp; weather</button>
      <button aria-controls="labels" aria-pressed="true">Labels</button>
      <button class="walk">Walk</button>
      <button aria-controls="help" aria-expanded="false">Help</button>`, this.el);
    this.walk = $('button.walk', tools);
    const scene = el('div', '', '', this.el);
    scene.id = 'scene';
    const help = el('div', '', `
      <p>${coarsePointer() ? 'Drag to move. Pinch to zoom. Turn with two fingers.' :
        'Drag to move, right-drag to turn and scroll to zoom. Press / to search.'}</p>
      <p>Choose Walk to land near the centre of the view. Drag to look around and select a spot to walk there. Select a person, tram or car to follow them. Choose Map to fly up.</p>
      <p>Time follows Warsaw. Typical weather is a seasonal simulation. The river slider appears near the Vistula.</p>
      <button class="quality" aria-controls="perf" aria-expanded="false">Graphics settings</button>`, this.el);
    help.id = 'help';
    const labels = $('button[aria-controls="labels"]', tools);
    labels.onclick = () => labels.setAttribute('aria-pressed', String(!document.body.classList.toggle('no-labels')));
    const toggle = (id: string) => {
      for (const section of [scene, help]) {
        section.hidden = section.id !== id;
        $(`button[aria-controls="${section.id}"]`, tools).setAttribute('aria-expanded', String(!section.hidden));
      }
    };
    for (const section of [scene, help])
      $(`button[aria-controls="${section.id}"]`, tools).onclick = () => toggle(section.hidden ? section.id : '');
    this.search.input.addEventListener('focus', () => {
      if (!help.hidden || innerWidth < 760) toggle('');
    });
    this.walk.addEventListener('click', () => toggle(''));
    toggle(innerWidth >= 760 && innerHeight >= 550 ? 'scene' : '');
    const quality = $('.quality', help);
    quality.onclick = () => quality.setAttribute('aria-expanded', String(document.body.classList.toggle('show-perf')));
    this.el.addEventListener('keydown', e => {
      if (e.key === 'Escape') { toggle(''); e.stopPropagation(); }
    });
    this.date = new Slider(scene, { name: 'Date', min: 1, max: 365, step: 1, marks: days, near: 3, log: false, show: dayMonth, onInput: onDay, onChange: onDayEnd });
    this.time = new Slider(scene, { name: 'Warsaw time', min: 0, max: 24 - 1 / 60, step: 1 / 60, marks: {}, near: 1 / 3, log: false, show: hhmm, onInput: onHour });
    this.sky = choices('sky', 'Weather', weathers, scene);
    this.sky.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (b) onWeather(b.dataset.v!); });
    this.river = new Slider(scene, { name: 'Vistula water level', min: Math.min(...Object.values(river)), max: 1150, step: 1, marks: river, near: 20, log: true, shift: 460, show: (cm) => `Vistula ${cm} cm`, onInput: onRiver });
    this.river.input.disabled = true;
  }

  setDay(d: number, times: Record<string, number>) { this.date.set(d); this.time.setMarks(times); }
  setDays(days: Record<string, number>) { this.date.setMarks(days); this.date.set(this.date.value); }
  setHour(h: number) { if (document.activeElement !== this.time.input) this.time.set(h); }
  setWeather(w: string, mark: string) {
    this.sky.querySelectorAll('button').forEach(b => {
      b.classList.toggle('on', b.dataset.v === w);
      b.setAttribute('aria-pressed', String(b.dataset.v === w));
    });
    $('.val', this.sky).innerHTML = `Weather${mark ? ` <span class="mark">${mark}</span>` : ''}`;
  }
  offer(w: string, possible: boolean) { $<HTMLButtonElement>(`button[data-v="${w}"]`, this.sky).disabled = !possible; }
  setRiver(cm: number) { this.river.set(cm); }
  showRiver(on: boolean) { this.river.input.closest('.row')!.classList.toggle('off', !on); }
  get rect() { return this.el.getBoundingClientRect(); }
}
