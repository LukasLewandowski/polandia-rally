/** The rows of the settings for the voice chat, and the list of the microphones in them. In a file of its own because settings.ts needs it and everything else needs settings.ts. */
import type { Device } from '../audio/radio';
import { TALK_KEYS } from '../net/voice';
import type { Row } from './settings';
import { tr } from '../content/lang';

/** The names are known as soon as the player has allowed one of them. */
const microphones: [value: string, label: string][] = [['', tr('Default', 'Domyślny')]];
/** What is plugged in now; chosen = the one from the settings, which may lie in a drawer. */
export function setMicrophones(all: readonly Device[], chosen: string) { microphones.splice(1, microphones.length, ...all.map((d): [string, string] => [d.id, d.name])); if (chosen && !all.some(d => d.id === chosen)) microphones.push([chosen, all.length ? tr('Not connected', 'Niepodłączony') : tr('As chosen', 'Wybrany')]); }

export const VOICE_ROWS: Row[] = [
  { kind: 'choice', key: 'talk', label: tr('Microphone', 'Mikrofon'), group: tr('Voice chat', 'Rozmowa'), options: [['on', tr('Always on', 'Zawsze włączony')], ['hold', tr('Hold a key', 'Z klawiszem')]], help: tr('In an online race, when both have switched voice chat on.', 'W wyścigu online, gdy obie osoby włączą rozmowę.'), valid: v => v === 'on' || v === 'hold' },
  { kind: 'choice', key: 'talkKey', label: tr('Key to talk', 'Klawisz rozmowy'), options: TALK_KEYS.map(([code, name]): [string, string] => [code, name]), help: tr('On a gamepad: press the right stick.', 'Na padzie: wciśnij prawą gałkę.'), valid: v => TALK_KEYS.some(k => k[0] === v) },
  { kind: 'choice', key: 'microphone', label: tr('Device', 'Urządzenie'), options: microphones, help: tr('All of them stand here once voice chat has been on.', 'Cała lista pojawi się po pierwszym włączeniu rozmowy.'), valid: v => typeof v === 'string' && v.length < 200 },
  { kind: 'scale', key: 'voiceVolume', label: tr('Other driver', 'Głos rywala'), min: 0, max: 2, step: .1, text: v => (v < .005 ? tr('Off', 'Wył.') : Math.round(v * 100) + ' %'), help: tr('How loud you hear the other one. The engine steps back for the voice.', 'Głośność rozmówcy. Silnik cichnie, gdy ktoś mówi.'), valid: v => typeof v === 'number' && v >= 0 && v <= 2 },
];
