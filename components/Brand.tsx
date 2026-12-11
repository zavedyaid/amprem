import Link from 'next/link'

type Props = {
  href?: string
  label: string
  small?: string
}

/** Logo "am / <label>" dengan kotak mark hitam. */
export default function Brand({ href = '/', label, small = 'by zavedya' }: Props) {
  return (
    <Link className="brand" href={href}>
      <span className="mark">am</span>
      <span className="txt">
        am <i>/</i> {label}
        <small>{small}</small>
      </span>
    </Link>
  )
}
