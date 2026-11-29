import { RESULT } from './data'

/**
 * Her released mark as a chip that flies from her phone onto the Tests line of her CA card. Its
 * gate shows it only while it flies (applyState).
 */
export function MarkChip() {
  return (
    <div className="ac-gate" data-cs="chip-gate">
      <span className="fly" data-cs="chip" aria-hidden="true">
        {RESULT.total}
      </span>
    </div>
  )
}
