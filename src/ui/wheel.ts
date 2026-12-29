import { h } from './dom';
import { channels, isWheel, wheelProfile, readWheel, saveWheel, travel, valid, type Profile } from '../game/wheel';
import { tr } from '../content/lang';

const all = [
  tr('Center the wheel. Press and release each pedal before capturing neutral.', 'Ustaw kierownicę prosto. Naciśnij i puść każdy pedał, potem zapisz położenie.'),
  tr('Turn fully left and hold.', 'Skręć do oporu w lewo i trzymaj.'),
  tr('Turn fully right and hold.', 'Skręć do oporu w prawo i trzymaj.'),
  tr('Center the wheel. Hold the throttle all the way down.', 'Ustaw kierownicę prosto. Wciśnij gaz do końca i trzymaj.'),
  tr('Release the throttle. Hold the brake all the way down.', 'Puść gaz. Wciśnij hamulec do końca i trzymaj.'),
  tr('Release the pedals. Hold the upshift paddle.', 'Puść pedały. Trzymaj łopatkę biegu w górę.'),
  tr('Release the other controls. Hold the downshift paddle.', 'Puść resztę. Trzymaj łopatkę biegu w dół.'),
  tr('Hold a button for the handbrake.', 'Trzymaj przycisk, który ma być hamulcem ręcznym.'),
  tr('Hold a button to talk to the other driver in an online race.', 'Trzymaj przycisk do rozmowy z rywalem w wyścigu online.'),
  tr('Check the bars, then center the wheel and release the controls.', 'Sprawdź paski, potem ustaw kierownicę prosto i puść wszystko.'),
];
const buttons = ['up', 'down', 'hand', 'talk'] as const;

/** net = there are races online (src/content/features.ts), so a button to talk makes sense */
export function wheelPage(close: () => void, net = true) {
  const steps = net ? all : all.filter((_, i) => i !== 8), check = steps.length - 1;
  const device = h('select'), message = h('p', 'wheel-message'), prompt = h('h2'), count = h('small');
  device.setAttribute('aria-label', tr('Steering wheel', 'Kierownica'));
  const next = h('button', 'wheel-next'), skip = h('button', '', tr('Skip', 'Pomiń')), restart = h('button', '', tr('Start over', 'Od nowa'));
  const forget = h('button', '', tr('Forget wheel', 'Zapomnij kierownicę')), back = h('button', '', tr('Back', 'Wstecz'));
  const rows = h('div', 'wheel-bars'), actions = h('div', 'wheel-actions', next, skip, restart, forget);
  const bars = [tr('Steering', 'Skręt'), tr('Throttle', 'Gaz'), tr('Brake', 'Hamulec')].map(label => {
    const line = h('i'), text = h('b');
    rows.append(h('div', '', label, h('span', '', line), text));
    return (x: number, center = false) => {
      const pct = Math.round(100 * x);
      line.style.width = Math.abs(pct) / (center ? 2 : 1) + '%';
      line.style.left = (center ? 50 + Math.min(0, pct / 2) : 0) + '%';
      text.textContent = pct + '%';
    };
  });
  const keys = h('p', 'wheel-keys');
  const el = h('section', 'page plate wheel-setup', h('div', 'body',
    h('header', '', h('h1', '', tr('Steering wheel', 'Kierownica')), back), device, count, prompt, rows, keys, message, actions,
    h('small', '', tr('Use Manual in Settings for paddle shifts. Center the wheel and release the pedals before driving.', 'Biegi z łopatek działają ze skrzynią ręczną (Ustawienia). Przed jazdą ustaw kierownicę prosto i puść pedały.'))));
  message.setAttribute('role', 'status');
  let step = 0, rest: number[] = [], draft: Partial<Profile> = {}, list = '';
  const pads = () => Array.from(navigator.getGamepads?.() ?? []).filter((g): g is Gamepad => !!g?.connected);
  const selected = () => pads().find(g => g.index === Number(device.value));
  function start() {
    const g = selected(), profile = wheelProfile();
    draft = g ? { id: g.id, axes: g.axes.length, buttons: g.buttons.length } : {};
    show(g && profile && g.id === profile.id && g.axes.length === profile.axes && g.buttons.length === profile.buttons ? -1 : 0);
  }
  function show(i: number) {
    step = i;
    count.textContent = i < 0 ? tr('Calibrated', 'Gotowe do jazdy') : tr('Step ', 'Krok ') + (i + 1) + ' / ' + steps.length;
    prompt.textContent = i < 0 ? tr('Test the wheel, pedals and buttons.', 'Wypróbuj kierownicę, pedały i przyciski.') : steps[i];
    next.textContent = i < 0 ? tr('Recalibrate', 'Ustaw od nowa') : i === check ? tr('Save', 'Zachowaj') : tr('Capture', 'Zapisz położenie');
    skip.hidden = i < 5 || i >= check; restart.hidden = i <= 0; forget.hidden = !wheelProfile();
    message.textContent = device.value ? tr('Hold each control while you select Capture or press Enter.', 'Trzymaj i jednocześnie naciśnij Enter albo „Zapisz położenie”.') : tr('Connect a wheel and press a button. Your browser must expose it as a gamepad.', 'Podłącz kierownicę i naciśnij na niej przycisk. Przeglądarka musi ją widzieć jako pad.');
    if (i === check || i < 0) message.textContent = tr('Turn the wheel and press each pedal to check its range.', 'Pokręć kierownicą i naciśnij każdy pedał, żeby sprawdzić zakres.');
  }
  function capture() {
    const g = selected();
    if (!g || g.id !== draft.id || g.axes.length !== draft.axes || g.buttons.length !== draft.buttons) return start();
    const now = channels(g), error = (text: string) => { message.textContent = text; };
    if (step < 0) return show(0);
    if (step === 0) rest = now;
    else if (step <= 4) {
      const t = travel(rest, now, step <= 2 ? g.axes.length : now.length);
      if (!t) return error(tr('No clear movement. Hold the control at the end of its travel.', 'Nie widać wyraźnego ruchu. Trzymaj w skrajnym położeniu.'));
      if (step === 1) draft.left = t;
      if (step === 2) {
        if (t.channel !== draft.left!.channel || (t.end - t.rest) * (draft.left!.end - t.rest) >= 0) return error(tr('Use the same steering axis in the opposite direction.', 'Skręć tą samą kierownicą w przeciwną stronę.'));
        draft.right = t;
      }
      if (step >= 3 && t.channel === draft.left!.channel) return error(tr('Center the wheel before capturing a pedal.', 'Najpierw ustaw kierownicę prosto, potem pedał.'));
      if (step === 3) draft.gas = t;
      if (step === 4) {
        draft.brake = t;
        if (!valid(draft as Profile)) return error(tr('Release the throttle and press only the brake.', 'Puść gaz i wciśnij tylko hamulec.'));
      }
    } else if (step < check) {
      const pressed = g.buttons.flatMap((b, i) => b.pressed ? [i] : []);
      if (pressed.length !== 1) return error(tr('Hold one button or select Skip.', 'Trzymaj jeden przycisk albo wybierz „Pomiń”.'));
      const candidate = { ...draft, [buttons[step - 5]]: pressed[0] };
      if (!valid(candidate as Profile)) return error(tr('Already assigned. Choose another button or skip.', 'Ten przycisk jest już zajęty. Wybierz inny albo pomiń.'));
      draft = candidate;
    } else {
      const p = draft as Profile;
      if (!valid(p)) return error(tr('Incomplete calibration. Select Start over.', 'Czegoś brakuje. Wybierz „Od nowa”.'));
      const r = readWheel(p, g);
      if (r.gas || r.brake || r.up || r.down || r.hand || r.talk || Math.abs(r.steer) > .12) return error(tr('Center the wheel and release all controls to save.', 'Żeby zachować, ustaw kierownicę prosto i puść wszystko.'));
      const saved = saveWheel(p);
      start(); message.textContent = saved ? tr('Saved on this device.', 'Zapisane na tym komputerze.') : tr('Storage unavailable. Active for this visit only.', 'Nie da się zapisać. Działa tylko do zamknięcia strony.');
      return;
    }
    show(step + 1);
  }
  function update() {
    const all = pads(), signature = JSON.stringify(all.map(g => [g.index, g.id, g.axes.length, g.buttons.length]));
    if (signature !== list) {
      list = signature;
      const preferred = all.find(g => wheelProfile()?.id === g.id) ?? all.find(isWheel) ?? all[0];
      device.replaceChildren(...all.map(g => new Option(g.id, String(g.index))));
      if (preferred) device.value = String(preferred.index);
      else device.append(new Option(tr('Waiting for a wheel…', 'Czekam na kierownicę…'), ''));
      next.disabled = device.disabled = !preferred;
      start();
    }
    const g = all.find(g => g.index === Number(device.value)), p = step < 0 ? wheelProfile() : draft as Profile;
    const r = g && p && valid(p) ? readWheel(p, g) : null;
    bars[0](r?.steer ?? 0, true); bars[1](r?.gas ?? 0); bars[2](r?.brake ?? 0);
    keys.textContent = r ? [r.up && tr('Shift up', 'Bieg w górę'), r.down && tr('Shift down', 'Bieg w dół'), r.hand && tr('Handbrake', 'Hamulec ręczny'), r.talk && tr('Talk', 'Rozmowa')].filter(Boolean).join('   ·   ') :
      g ? channels(g).slice(0, g.axes.length).map((x, i) => 'A' + (i + 1) + '  ' + x.toFixed(2)).join('    ') : '';
  }
  device.onchange = start; back.onclick = close; next.onclick = capture;
  skip.onclick = () => show(step + 1);
  restart.onclick = () => { start(); show(0); };
  forget.onclick = () => { const saved = saveWheel(null); start(); if (!saved) message.textContent = tr('Storage unavailable. Cleared for this visit only.', 'Nie da się zapisać. Zapomniana tylko do zamknięcia strony.'); };
  return { name: 'wheel', el, open() { update(); next.focus(); }, update, nav() { return true; } };
}
