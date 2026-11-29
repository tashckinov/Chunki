import { DAY_LABELS } from '../../lib/schedule';

const names = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'];

export function WeekdayPicker({ days, onChange, limit = 7, min = 0, disabled = false }: {
  days: number[];
  onChange: (days: number[]) => void;
  limit?: number;
  min?: number;
  disabled?: boolean;
}) {
  return <fieldset disabled={disabled}>
    <legend className="mb-1.5 text-meta">Дни занятий</legend>
    <div className="flex flex-wrap gap-1.5">
      {DAY_LABELS.map((label, day) => {
        const selected = days.includes(day);
        return <button key={day} type="button" aria-label={names[day]} aria-pressed={selected}
          disabled={selected ? days.length <= min : days.length >= limit}
          className={`pressable min-h-9 min-w-9 rounded-full px-2 text-sm font-medium disabled:opacity-60 ${selected ? 'bg-accent text-on-accent' : 'bg-surface-subtle text-text'}`}
          onClick={() => onChange(selected ? days.filter((value) => value !== day) : [...days, day].sort())}>{label}</button>;
      })}
    </div>
  </fieldset>;
}
