/**
 * BreadcrumbArrow — трикутна стрілка-розділювач між хлібними крихтами
 * (замість "/"), у тоні Porto.
 */
export default function BreadcrumbArrow() {
  return (
    <svg
      width="7"
      height="10"
      viewBox="0 0 7 10"
      className="shrink-0 text-gray-300"
      aria-hidden="true"
    >
      <path d="M0.5 0.5L6 5L0.5 9.5" stroke="currentColor" strokeWidth="1.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
