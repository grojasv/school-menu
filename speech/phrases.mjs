// Every text Gus says in his recorded voice, for the recording tool (kit/tools/speech.mjs, docs in rvlabs-skeleton SPEECH.md).
// A text that is not here is read by the phone's voice.
// Only Gus's own lines (data/lines.json: the greeting, a day ahead or past, the weekend, a holiday, no classes, no menu yet,
// a load error, a poke, the secrets). They never change with the month. The menu itself (the day, the dishes, the dinner
// idea) is new every month and is read by the phone's voice: recording it would mean a clip set per month that someone,
// or a workflow after each update, must keep current, and the check in npm test would fail whenever a month landed first.
export default function phrases({ lines }) {
  return lines();
}
