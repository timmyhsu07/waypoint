import { buttonLabel, clockText, leftS, type Timer } from './timer'

type Props = { timer: Timer; now: number; onToggle: () => void; onReset: () => void }

/** O10: the footer's timer cell: time left, the to do it runs for (or Focus), Start/Pause/Resume and Reset. */
export default function TimerCell({ timer, now, onToggle, onReset }: Props) {
  const left = clockText(leftS(timer, now))
  return (
    <div className="fc inv tmr" role="group" aria-label="Focus timer">
      <span style={{ fontWeight: 700 }}>Timer</span>
      <span className="big tmr-clock" role="timer" aria-label={`${left} left`}>
        {left}
      </span>
      <span className="tmr-task">{timer.task ? timer.task.title : 'Focus'}</span>
      <button className="tbtn" onClick={onToggle}>
        {buttonLabel(timer)}
      </button>
      <button className="tbtn" onClick={onReset}>
        Reset
      </button>
    </div>
  )
}
